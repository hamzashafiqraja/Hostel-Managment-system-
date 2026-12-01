const mongoose = require("mongoose");
const { Bed, Room, Booking } = require("../models");

let lastRelease = 0;

/**
 * Releases seats whose temporary hold has expired and cancels the related applications.
 * Runs from the cron job and (throttled) before availability is read / seats are reserved.
 */
async function releaseExpiredReservations(force = false) {
  const now = Date.now();
  if (!force && now - lastRelease < 15000) return 0;
  lastRelease = now;
  const { notify } = require("./notification.service");
  const expired = await Booking.find({
    active: true,
    status: { $in: ["pending", "under_review", "accepted", "awaiting_payment"] },
    reservedUntil: { $lt: new Date() },
  }).limit(200);
  for (const b of expired) {
    const upd = await Booking.updateOne(
      { _id: b._id, active: true, status: b.status },
      { $set: { status: "cancelled", active: false }, $push: { history: { status: "cancelled", byRole: "system", note: "Seat hold expired", at: new Date() } } }
    );
    if (upd.modifiedCount) {
      await Bed.updateOne({ _id: b.bed, currentBooking: b._id }, { $set: { status: "available" }, $unset: { currentBooking: "", reservedUntil: "" } });
      await require("../models").FeeInvoice.updateMany({ booking: b._id, paidAmount: 0, status: { $in: ["unpaid", "overdue"] } }, { $set: { status: "void" } });
      await notify(b.student, { type: "booking_expired", title: "Seat hold expired", message: "Your seat hold expired and the application was cancelled. You can apply again if the seat is still free.", link: "/student/bookings" });
    }
  }
  return expired.length;
}

/**
 * Live availability, derived from Bed documents (never from a stored counter).
 * Returns Map<hostelId, { totalBeds, availableBeds, occupiedBeds, minRent, maxRent, roomTypes, hasAC, hasAttached }>
 */
async function computeHostelStats(hostelIds) {
  await releaseExpiredReservations();
  const ids = hostelIds.map((i) => new mongoose.Types.ObjectId(String(i)));
  const [rooms, bedAgg] = await Promise.all([
    Room.find({ hostel: { $in: ids } }).lean(),
    Bed.aggregate([{ $match: { hostel: { $in: ids } } }, { $group: { _id: { room: "$room", status: "$status" }, n: { $sum: 1 } } }]),
  ]);
  const perRoom = {};
  for (const r of bedAgg) {
    perRoom[r._id.room] = perRoom[r._id.room] || {};
    perRoom[r._id.room][r._id.status] = r.n;
  }
  const out = new Map();
  for (const id of ids) out.set(String(id), { totalBeds: 0, availableBeds: 0, occupiedBeds: 0, minRent: null, maxRent: null, roomTypes: [], hasAC: false, hasAttached: false, rooms: [] });
  for (const room of rooms) {
    const s = out.get(String(room.hostel));
    if (!s) continue;
    const c = perRoom[room._id] || {};
    const total = Object.values(c).reduce((a, b) => a + b, 0);
    const available = room.status === "active" ? c.available || 0 : 0;
    s.totalBeds += total;
    s.availableBeds += available;
    s.occupiedBeds += (c.occupied || 0) + (c.reserved || 0);
    s.rooms.push({ _id: room._id, type: room.type, rent: room.rentPerBed, hasAC: room.hasAC, bathroom: room.bathroom, available });
    if (room.status === "active") {
      s.minRent = s.minRent === null ? room.rentPerBed : Math.min(s.minRent, room.rentPerBed);
      s.maxRent = s.maxRent === null ? room.rentPerBed : Math.max(s.maxRent, room.rentPerBed);
      if (!s.roomTypes.includes(room.type)) s.roomTypes.push(room.type);
      if (room.hasAC) s.hasAC = true;
      if (room.bathroom === "attached") s.hasAttached = true;
    }
  }
  return out;
}

module.exports = { releaseExpiredReservations, computeHostelStats };
