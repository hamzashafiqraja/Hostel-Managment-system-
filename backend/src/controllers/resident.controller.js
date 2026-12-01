const { Resident, User, Hostel, Room, Bed, FeeInvoice, Booking } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const svc = require("../services/booking.service");
const { notify } = require("../services/notification.service");
const { ROLES } = require("../config/constants");
const logActivity = require("../utils/activityLogger");

// Owner: full records. Reception: limited view (name, room) only.
exports.list = asyncHandler(async (req, res) => {
  const filter = { hostel: req.hostel._id };
  if (req.query.status) filter.status = req.query.status; else filter.status = "active";
  const full = req.user.role === ROLES.OWNER;
  const residents = await Resident.find(filter).sort({ createdAt: -1 })
    .populate({ path: "user", select: full ? "name phone email avatar studentProfile" : "name avatar" })
    .populate("room", "roomNumber type").populate("bed", "label");
  const out = residents.map((r) => full ? r : { _id: r._id, user: r.user, room: r.room, bed: r.bed, status: r.status });
  const dues = full ? await FeeInvoice.aggregate([{ $match: { hostel: req.hostel._id, status: { $in: ["unpaid", "partial", "overdue"] } } }, { $group: { _id: "$student", due: { $sum: { $subtract: ["$total", "$paidAmount"] } } } }]) : [];
  const dueMap = Object.fromEntries(dues.map((d) => [String(d._id), d.due]));
  res.json({ residents: out.map((r) => (full ? { ...r.toObject(), outstanding: dueMap[String(r.user._id)] || 0 } : r)) });
});

// Owner-only: sensitive student record incl. CNIC, kept off public APIs.
exports.getOne = asyncHandler(async (req, res) => {
  const r = await Resident.findOne({ _id: req.params.id, hostel: req.hostel._id }).populate("room", "roomNumber type").populate("bed", "label");
  if (!r) throw new ApiError(404, "Resident not found.");
  const user = await User.findById(r.user).select("+cnic");
  const invoices = await FeeInvoice.find({ resident: r._id }).sort({ createdAt: -1 }).limit(24);
  res.json({ resident: r, student: user, invoices });
});

exports.update = asyncHandler(async (req, res) => {
  const r = await Resident.findOneAndUpdate({ _id: req.params.id, hostel: req.hostel._id }, { $set: req.body }, { new: true, runValidators: true });
  if (!r) throw new ApiError(404, "Resident not found.");
  await logActivity(req, "resident.update", "Resident", r._id, req.body, req.hostel._id);
  res.json({ resident: r });
});

exports.admit = asyncHandler(async (req, res) => {
  const student = await User.findOne({ email: req.body.studentEmail.toLowerCase(), role: ROLES.STUDENT, isActive: true });
  if (!student) throw new ApiError(404, "No student account found with that email. Ask the student to register first.");
  const { booking, resident } = await svc.admitResident({ hostel: req.hostel, student, bedId: req.body.bedId, checkIn: req.body.checkIn, expectedCheckOut: req.body.expectedCheckOut, messSubscribed: req.body.messSubscribed, actor: req.user });
  await logActivity(req, "resident.admit", "Resident", resident._id, { student: student.email }, req.hostel._id);
  res.status(201).json({ booking, resident });
});

/* ---------- student side ---------- */
exports.me = asyncHandler(async (req, res) => {
  const r = await Resident.findOne({ user: req.user._id, status: "active" }).populate("room", "roomNumber type bathroom hasAC rentPerBed images").populate("bed", "label");
  if (!r) return res.json({ resident: null });
  const hostel = await Hostel.findById(r.hostel).select("name address area phone whatsapp rules emergencyContacts fees facilities");
  const due = await FeeInvoice.aggregate([{ $match: { student: req.user._id, status: { $in: ["unpaid", "partial", "overdue"] } } }, { $group: { _id: null, due: { $sum: { $subtract: ["$total", "$paidAmount"] } } } }]);
  res.json({ resident: r, hostel, outstanding: due[0]?.due || 0 });
});

exports.requestCheckout = asyncHandler(async (req, res) => {
  const r = await Resident.findOne({ user: req.user._id, status: "active" });
  if (!r) throw new ApiError(404, "You are not currently a resident.");
  r.checkoutRequested = true; r.checkoutRequestNote = req.body.note; await r.save();
  const hostel = await Hostel.findById(r.hostel);
  await notify(hostel.owner, { type: "checkout_request", title: "Check-out request", message: `${req.user.name} asked to check out.${req.body.note ? " " + req.body.note : ""}`, link: "/owner/residents" });
  res.json({ message: "Check-out request sent to the hostel.", resident: r });
});

exports.toggleMess = asyncHandler(async (req, res) => {
  const r = await Resident.findOneAndUpdate({ user: req.user._id, status: "active" }, { $set: { messSubscribed: !!req.body.messSubscribed } }, { new: true });
  if (!r) throw new ApiError(404, "You are not currently a resident.");
  res.json({ resident: r });
});
