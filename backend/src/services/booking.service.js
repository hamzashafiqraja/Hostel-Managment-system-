const mongoose = require("mongoose");
const env = require("../config/env");
const { Bed, Room, Hostel, Booking, Resident, FeeInvoice } = require("../models");
const { ApiError } = require("../utils/ApiError");
const { TRANSITIONS, ROLES } = require("../config/constants");
const { notify } = require("./notification.service");
const { releaseExpiredReservations } = require("./availability.service");
const invoices = require("./invoice.service");

const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

async function releaseBed(bedId, bookingId) {
  await Bed.updateOne({ _id: bedId, currentBooking: bookingId }, { $set: { status: "available" }, $unset: { currentBooking: "", reservedUntil: "" } });
}

/**
 * Atomically claims a bed. The filter {status:"available"} guarantees that, when several
 * requests race for the same seat, exactly one update matches. All others get null -> 409.
 */
async function claimBed(bedId, bookingId, status, until) {
  const set = { status, currentBooking: bookingId };
  const update = until ? { $set: { ...set, reservedUntil: until } } : { $set: set, $unset: { reservedUntil: "" } };
  return Bed.findOneAndUpdate({ _id: bedId, status: "available" }, update, { new: true });
}

async function createBooking({ student, bedId, message, moveInDate, expectedCheckOut }) {
  await releaseExpiredReservations(true);
  const bed = await Bed.findById(bedId);
  if (!bed) throw new ApiError(404, "Seat not found.");
  const hostel = await Hostel.findOne({ _id: bed.hostel, ...Hostel.publicFilter() });
  if (!hostel) throw new ApiError(400, "This hostel is not accepting applications.");
  const room = await Room.findById(bed.room);
  if (!room || room.status !== "active") throw new ApiError(409, "This room is not available right now.");
  if (await Booking.exists({ student: student._id, active: true }))
    throw new ApiError(409, "You already have an active booking or application. Cancel it before applying elsewhere.");

  const bookingId = new mongoose.Types.ObjectId();
  const until = hoursFromNow(env.PENDING_HOLD_HOURS);
  const claimed = await claimBed(bed._id, bookingId, "reserved", until);
  if (!claimed) throw new ApiError(409, "Sorry, this seat was just taken. Please choose another seat.");

  let booking;
  try {
    booking = await Booking.create({
      _id: bookingId, student: student._id, hostel: hostel._id, room: room._id, bed: bed._id,
      message, moveInDate, expectedCheckOut, reservedUntil: until,
      history: [{ status: "pending", by: student._id, byRole: ROLES.STUDENT, note: "Application submitted" }],
    });
  } catch (e) {
    await releaseBed(bed._id, bookingId); // roll back the claim
    if (e.code === 11000) throw new ApiError(409, "This seat or your account already has an active booking.");
    throw e;
  }
  await notify(hostel.owner, { type: "booking_new", title: "New booking application", message: `${student.name} applied for room ${room.roomNumber} (${bed.label}).`, link: "/owner/applications" });
  await notify(student._id, { type: "booking_submitted", title: "Application submitted", message: `Your application to ${hostel.name} was sent. The seat is held for ${env.PENDING_HOLD_HOURS} hours while the owner reviews it.`, link: "/student/bookings" });
  return booking;
}

/** Walk-in admission by the owner: seat is claimed as occupied and a resident record is created. */
async function admitResident({ hostel, student, bedId, checkIn, expectedCheckOut, messSubscribed, actor }) {
  const bed = await Bed.findOne({ _id: bedId, hostel: hostel._id });
  if (!bed) throw new ApiError(404, "Seat not found in your hostel.");
  const room = await Room.findById(bed.room);
  if (!room || room.status !== "active") throw new ApiError(409, "This room is not available right now.");
  if (await Booking.exists({ student: student._id, active: true })) throw new ApiError(409, "This student already has an active booking or residence.");
  const bookingId = new mongoose.Types.ObjectId();
  const claimed = await claimBed(bed._id, bookingId, "occupied");
  if (!claimed) throw new ApiError(409, "This seat is not available.");
  try {
    const booking = await Booking.create({
      _id: bookingId, student: student._id, hostel: hostel._id, room: room._id, bed: bed._id, status: "checked_in", expectedCheckOut,
      history: [{ status: "checked_in", by: actor._id, byRole: actor.role, note: "Direct admission by hostel" }],
    });
    const resident = await Resident.create({
      user: student._id, hostel: hostel._id, room: room._id, bed: bed._id, booking: booking._id, checkIn: checkIn || new Date(),
      expectedCheckOut, monthlyRent: room.rentPerBed, securityDeposit: hostel.fees.securityDeposit, messSubscribed: !!messSubscribed,
    });
    await notify(student._id, { type: "admission", title: "You have been admitted", message: `${hostel.name} admitted you to room ${room.roomNumber}, bed ${bed.label}.`, link: "/student/stay" });
    return { booking, resident };
  } catch (e) {
    await releaseBed(bed._id, bookingId);
    await Booking.deleteOne({ _id: bookingId });
    if (e.code === 11000) throw new ApiError(409, "Could not admit: duplicate active booking or resident.");
    throw e;
  }
}

function assertPermission(booking, to, actor) {
  if (!actor) return; // system action
  if (actor.role === ROLES.STUDENT) {
    if (String(booking.student) !== String(actor._id)) throw new ApiError(403, "This is not your booking.");
    if (to !== "cancelled") throw new ApiError(403, "Students can only cancel their own application.");
    return;
  }
  if (actor.role === ROLES.ADMIN) { if (!["cancelled", "rejected"].includes(to)) throw new ApiError(403, "Admins can only cancel or reject bookings."); return; }
  if (actor.role === ROLES.OWNER) return; // hostel ownership is checked by the controller
  throw new ApiError(403, "You do not have permission to change this booking.");
}

/** Booking state machine. Every transition keeps bed status, invoices and residents consistent. */
async function changeStatus(booking, to, { actor, note, checkIn, messSubscribed, deducted = 0, settlementNote } = {}) {
  if (!(TRANSITIONS[booking.status] || []).includes(to))
    throw new ApiError(409, `A booking that is "${booking.status.replace("_", " ")}" cannot move to "${to.replace("_", " ")}".`);
  assertPermission(booking, to, actor);
  const hostel = await Hostel.findById(booking.hostel);
  const room = await Room.findById(booking.room);
  const msg = { title: "", message: "", type: `booking_${to}` };
  let extraResult = {};

  switch (to) {
    case "under_review":
      msg.title = "Application under review"; msg.message = `${hostel.name} is reviewing your application.`;
      break;
    case "accepted": {
      const until = hoursFromNow(hostel.reservationHours || env.RESERVATION_HOURS);
      await Bed.updateOne({ _id: booking.bed, currentBooking: booking._id }, { $set: { reservedUntil: until } });
      booking.reservedUntil = until;
      msg.title = "Application accepted"; msg.message = `${hostel.name} accepted your application. Your seat is reserved until ${until.toLocaleString("en-PK")}.`;
      break;
    }
    case "awaiting_payment": {
      if (!booking.initialInvoice) {
        const inv = await invoices.createInitialInvoice(booking, hostel, room);
        booking.initialInvoice = inv._id;
        if (inv.status === "paid") extraResult.autoConfirm = true;
      }
      msg.title = "Payment due"; msg.message = "Please pay your admission invoice to confirm the seat. Payment counts only after the hostel verifies it.";
      break;
    }
    case "confirmed": {
      const inv = booking.initialInvoice ? await FeeInvoice.findById(booking.initialInvoice) : null;
      if (!inv || inv.status !== "paid") throw new ApiError(409, "The admission invoice must be fully paid and verified before confirming.");
      await Bed.updateOne({ _id: booking.bed, currentBooking: booking._id }, { $unset: { reservedUntil: "" } });
      booking.reservedUntil = undefined;
      msg.title = "Booking confirmed"; msg.message = `Your booking at ${hostel.name} is confirmed. Contact the hostel for your check-in date.`;
      break;
    }
    case "rejected":
    case "cancelled": {
      await releaseBed(booking.bed, booking._id);
      booking.active = false;
      const inv = booking.initialInvoice ? await FeeInvoice.findById(booking.initialInvoice) : null;
      if (inv) {
        if (inv.paidAmount === 0) { inv.status = "void"; await inv.save(); }
        else extraResult.refundNeeded = inv.paidAmount; // refunds are handled manually between owner and student
      }
      msg.title = to === "rejected" ? "Application rejected" : "Booking cancelled";
      msg.message = to === "rejected" ? `${hostel.name} could not accept your application.${note ? " Reason: " + note : ""}` : `The booking at ${hostel.name} was cancelled.`;
      break;
    }
    case "checked_in": {
      const exists = await Resident.findOne({ booking: booking._id });
      if (!exists) {
        const resident = await Resident.create({
          user: booking.student, hostel: hostel._id, room: room._id, bed: booking.bed, booking: booking._id,
          checkIn: checkIn || new Date(), expectedCheckOut: booking.expectedCheckOut, monthlyRent: room.rentPerBed,
          securityDeposit: hostel.fees.securityDeposit, messSubscribed: !!messSubscribed,
        });
        if (booking.initialInvoice) await FeeInvoice.updateOne({ _id: booking.initialInvoice }, { $set: { resident: resident._id } });
      }
      await Bed.updateOne({ _id: booking.bed, currentBooking: booking._id }, { $set: { status: "occupied" }, $unset: { reservedUntil: "" } });
      msg.title = "Checked in"; msg.message = `Welcome to ${hostel.name}! Your room is ${room.roomNumber}.`;
      break;
    }
    case "checked_out": {
      const resident = await Resident.findOne({ booking: booking._id });
      const deposit = resident?.securityDeposit || 0;
      const ded = Math.min(Math.max(Number(deducted) || 0, 0), deposit);
      if (resident) {
        resident.status = "checked_out"; resident.actualCheckOut = new Date(); resident.checkoutRequested = false;
        resident.depositSettlement = { refunded: deposit - ded, deducted: ded, note: settlementNote, settledAt: new Date() };
        await resident.save();
      }
      await releaseBed(booking.bed, booking._id);
      booking.active = false;
      msg.title = "Checked out"; msg.message = `You have been checked out of ${hostel.name}. Deposit refund: PKR ${deposit - ded}.`;
      break;
    }
    default: break;
  }

  booking.status = to;
  booking.history.push({ status: to, by: actor?._id, byRole: actor?.role || "system", note });
  if (actor?.role === ROLES.OWNER && note) booking.ownerNote = note;
  await booking.save();

  if (actor?.role !== ROLES.STUDENT) await notify(booking.student, { ...msg, link: "/student/bookings" });
  else await notify(hostel.owner, { type: "booking_cancelled", title: "Application cancelled", message: "A student cancelled their application.", link: "/owner/applications" });

  if (extraResult.autoConfirm) await changeStatus(booking, "confirmed", { actor: null, note: "No charges due" });
  return { booking, ...extraResult };
}

module.exports = { createBooking, admitResident, changeStatus, claimBed, releaseBed };
