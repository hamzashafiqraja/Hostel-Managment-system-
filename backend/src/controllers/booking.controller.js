const { Booking, Hostel, Bed, Room, Resident, User } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const svc = require("../services/booking.service");
const { ROLES } = require("../config/constants");
const logActivity = require("../utils/activityLogger");

const populate = [
  { path: "student", select: "name phone email avatar studentProfile" },
  { path: "hostel", select: "name area phone whatsapp address" },
  { path: "room", select: "roomNumber type rentPerBed bathroom hasAC" },
  { path: "bed", select: "label status" },
  { path: "initialInvoice", select: "invoiceNo total paidAmount status dueDate" },
];

exports.create = asyncHandler(async (req, res) => {
  const booking = await svc.createBooking({ student: req.user, ...req.body });
  await logActivity(req, "booking.create", "Booking", booking._id, {}, booking.hostel);
  res.status(201).json({ booking: await Booking.findById(booking._id).populate(populate) });
});

exports.my = asyncHandler(async (req, res) => {
  res.json({ bookings: await Booking.find({ student: req.user._id }).sort({ createdAt: -1 }).populate(populate) });
});

exports.ownerList = asyncHandler(async (req, res) => {
  const filter = { hostel: req.hostel._id };
  if (req.query.status) filter.status = req.query.status;
  const bookings = await Booking.find(filter).sort({ createdAt: -1 }).limit(300).populate(populate);
  res.json({ bookings });
});

exports.getOne = asyncHandler(async (req, res) => {
  const b = await Booking.findById(req.params.id).populate(populate);
  if (!b) throw new ApiError(404, "Booking not found.");
  const hostel = await Hostel.findById(b.hostel._id);
  const ok = req.user.role === ROLES.ADMIN || String(b.student._id) === String(req.user._id) || String(hostel.owner) === String(req.user._id);
  if (!ok) throw new ApiError(403, "You cannot view this booking.");
  res.json({ booking: b });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, "Booking not found.");
  const hostel = await Hostel.findById(booking.hostel);
  if (req.user.role === ROLES.OWNER && String(hostel.owner) !== String(req.user._id)) throw new ApiError(403, "This booking belongs to another hostel.");
  const { status, ...opts } = req.body;
  const result = await svc.changeStatus(booking, status, { actor: req.user, ...opts });
  await logActivity(req, `booking.${status}`, "Booking", booking._id, { note: opts.note }, booking.hostel);
  res.json({ booking: await Booking.findById(booking._id).populate(populate), refundNeeded: result.refundNeeded });
});

exports.adminList = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json({ bookings: await Booking.find(filter).sort({ createdAt: -1 }).limit(300).populate(populate) });
});
