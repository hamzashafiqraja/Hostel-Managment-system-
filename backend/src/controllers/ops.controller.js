const bcrypt = require("bcryptjs");
const { MessMenu, Complaint, Visitor, Review, Notification, Announcement, Staff, User, Resident, Hostel } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { notify } = require("../services/notification.service");
const { saveImage } = require("../utils/storage");
const { findVisible } = require("./hostel.controller");
const { ROLES } = require("../config/constants");
const logActivity = require("../utils/activityLogger");

/* ================= MESS ================= */
exports.getMess = asyncHandler(async (req, res) => {
  const h = await findVisible(req.params.id, req.user);
  const menus = await MessMenu.find({ hostel: h._id }).sort({ dayOfWeek: 1 });
  res.json({ menus, messFee: h.fees.messFee, messAvailable: h.facilities.includes("mess") });
});
exports.putMess = asyncHandler(async (req, res) => {
  for (const d of req.body.days) await MessMenu.updateOne({ hostel: req.hostel._id, dayOfWeek: d.dayOfWeek }, { $set: d }, { upsert: true });
  await logActivity(req, "mess.update", "MessMenu", undefined, {}, req.hostel._id);
  res.json({ menus: await MessMenu.find({ hostel: req.hostel._id }).sort({ dayOfWeek: 1 }) });
});
exports.myMess = asyncHandler(async (req, res) => {
  const r = await Resident.findOne({ user: req.user._id, status: "active" });
  if (!r) throw new ApiError(404, "Mess menus are available to current residents.");
  const h = await Hostel.findById(r.hostel).select("fees facilities");
  res.json({ menus: await MessMenu.find({ hostel: r.hostel }).sort({ dayOfWeek: 1 }), messFee: h.fees.messFee, subscribed: r.messSubscribed, hostelId: r.hostel });
});

/* ================= COMPLAINTS ================= */
exports.createComplaint = asyncHandler(async (req, res) => {
  const r = await Resident.findOne({ user: req.user._id, status: "active" });
  if (!r) throw new ApiError(403, "Only current residents can submit complaints or requests.");
  const data = { ...req.body, hostel: r.hostel, student: req.user._id };
  if (req.file) data.image = await saveImage(req.file, "complaints");
  const c = await Complaint.create(data);
  const h = await Hostel.findById(r.hostel);
  await notify(h.owner, { type: "complaint_new", title: `New ${c.kind}`, message: `${req.user.name}: ${c.title}`, link: "/owner/complaints" });
  res.status(201).json({ complaint: c });
});
exports.listComplaints = asyncHandler(async (req, res) => {
  const f = {};
  if (req.user.role === ROLES.STUDENT) f.student = req.user._id;
  else if (req.user.role === ROLES.OWNER) f.hostel = (await Hostel.findOne({ owner: req.user._id }))?._id;
  else if (req.user.role !== ROLES.ADMIN) throw new ApiError(403, "Not allowed.");
  if (req.query.status) f.status = req.query.status;
  if (req.query.kind) f.kind = req.query.kind;
  res.json({ complaints: await Complaint.find(f).sort({ createdAt: -1 }).limit(300).populate("student", "name phone").populate("hostel", "name") });
});
exports.updateComplaint = asyncHandler(async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  if (!c) throw new ApiError(404, "Complaint not found.");
  const h = await Hostel.findById(c.hostel);
  if (req.user.role !== ROLES.ADMIN && String(h.owner) !== String(req.user._id)) throw new ApiError(403, "This complaint belongs to another hostel.");
  if (req.body.status) c.status = req.body.status;
  if (req.body.response) c.responses.push({ by: req.user._id, byName: req.user.name, message: req.body.response });
  await c.save();
  await notify(c.student, { type: "complaint_update", title: "Complaint update", message: `"${c.title}" is now ${c.status.replace("_", " ")}.${req.body.response ? " " + req.body.response : ""}`, link: "/student/complaints" });
  await logActivity(req, "complaint.update", "Complaint", c._id, { status: c.status }, c.hostel);
  res.json({ complaint: c });
});

/* ================= VISITORS ================= */
exports.createVisitor = asyncHandler(async (req, res) => {
  const { residentId, ...rest } = req.body;
  if (!rest.cnic) delete rest.cnic;
  let resident = null;
  if (residentId) {
    resident = await Resident.findOne({ _id: residentId, hostel: req.hostel._id, status: "active" }).populate("user", "name");
    if (!resident) throw new ApiError(404, "Resident not found in this hostel.");
  }
  const v = await Visitor.create({ ...rest, hostel: req.hostel._id, resident: resident?._id, residentName: resident?.user?.name, recordedBy: req.user._id });
  if (resident) await notify(resident.user._id, { type: "visitor", title: "You have a visitor", message: `${v.name} is at reception (${v.purpose}).`, link: "/student", email: false });
  res.status(201).json({ visitor: v });
});
exports.listVisitors = asyncHandler(async (req, res) => {
  const f = { hostel: req.hostel._id };
  if (req.query.status) f.status = req.query.status;
  if (req.query.date) { const d = new Date(req.query.date); f.checkInAt = { $gte: d, $lt: new Date(d.getTime() + 864e5) }; }
  res.json({ visitors: await Visitor.find(f).sort({ checkInAt: -1 }).limit(300) });
});
exports.updateVisitor = asyncHandler(async (req, res) => {
  const v = await Visitor.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!v) throw new ApiError(404, "Visitor not found.");
  if (req.body.status === "checked_out") { if (v.status !== "approved") throw new ApiError(409, "Only approved visitors can be checked out."); v.checkOutAt = new Date(); }
  v.status = req.body.status; await v.save();
  res.json({ visitor: v });
});

/* ================= STAFF (reception accounts) ================= */
exports.listStaff = asyncHandler(async (req, res) => {
  res.json({ staff: await Staff.find({ hostel: req.hostel._id }).populate("user", "name email phone isActive lastLogin") });
});
exports.createStaff = asyncHandler(async (req, res) => {
  const { password, ...rest } = req.body;
  if (await User.exists({ email: rest.email.toLowerCase() })) throw new ApiError(409, "An account with this email already exists.");
  const user = await User.create({ ...rest, passwordHash: await bcrypt.hash(password, 12), role: ROLES.RECEPTION, hostel: req.hostel._id });
  const staff = await Staff.create({ user: user._id, hostel: req.hostel._id, createdBy: req.user._id });
  await logActivity(req, "staff.create", "Staff", staff._id, { email: user.email }, req.hostel._id);
  res.status(201).json({ staff: { ...staff.toObject(), user: user.toSafe() } });
});
exports.toggleStaff = asyncHandler(async (req, res) => {
  const s = await Staff.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!s) throw new ApiError(404, "Staff member not found.");
  const u = await User.findById(s.user); u.isActive = !u.isActive; await u.save();
  res.json({ isActive: u.isActive });
});
exports.deleteStaff = asyncHandler(async (req, res) => {
  const s = await Staff.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!s) throw new ApiError(404, "Staff member not found.");
  await User.deleteOne({ _id: s.user }); await s.deleteOne();
  res.json({ message: "Staff account removed." });
});

/* ================= REVIEWS ================= */
async function recomputeRating(hostelId) {
  const agg = await Review.aggregate([{ $match: { hostel: hostelId, status: "visible" } }, { $group: { _id: null, avg: { $avg: "$overall" }, n: { $sum: 1 } } }]);
  await Hostel.updateOne({ _id: hostelId }, { ratingAvg: agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0, ratingCount: agg[0]?.n || 0 });
}
exports.listReviews = asyncHandler(async (req, res) => {
  const h = await findVisible(req.params.id, req.user);
  const reviews = await Review.find({ hostel: h._id, status: "visible" }).sort({ createdAt: -1 }).limit(100).populate("student", "name avatar").lean();
  const cats = ["cleanliness", "security", "food", "facilities", "staff", "value"];
  const breakdown = Object.fromEntries(cats.map((c) => [c, reviews.length ? Math.round((reviews.reduce((a, r) => a + r.ratings[c], 0) / reviews.length) * 10) / 10 : 0]));
  res.json({ reviews: reviews.map((r) => ({ ...r, reports: undefined, student: { name: r.student?.name?.split(" ")[0] + (r.student?.name?.includes(" ") ? " " + r.student.name.split(" ").pop()[0] + "." : ""), avatar: r.student?.avatar } })), breakdown, average: h.ratingAvg, count: h.ratingCount });
});
exports.createReview = asyncHandler(async (req, res) => {
  const resident = await Resident.findOne({ user: req.user._id, hostel: req.params.id });
  if (!resident) throw new ApiError(403, "Only verified residents of this hostel can leave a review.");
  const vals = Object.values(req.body.ratings);
  const overall = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  const review = await Review.findOneAndUpdate({ hostel: req.params.id, student: req.user._id }, { $set: { ...req.body, overall, status: "visible" } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  await recomputeRating(review.hostel);
  const h = await Hostel.findById(req.params.id);
  await notify(h.owner, { type: "review_new", title: "New review", message: `${req.user.name} rated your hostel ${overall}/5.`, link: "/owner/reviews", email: false });
  res.status(201).json({ review });
});
exports.ownerReviews = asyncHandler(async (req, res) => {
  res.json({ reviews: await Review.find({ hostel: req.hostel._id }).sort({ createdAt: -1 }).populate("student", "name").select("-reports.by") });
});
exports.respondReview = asyncHandler(async (req, res) => {
  const r = await Review.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!r) throw new ApiError(404, "Review not found.");
  r.ownerResponse = { message: req.body.message, at: new Date() }; await r.save();
  res.json({ review: r });
});
exports.reportReview = asyncHandler(async (req, res) => {
  const r = await Review.findById(req.params.id);
  if (!r) throw new ApiError(404, "Review not found.");
  const hostel = await Hostel.findById(r.hostel);
  if (String(hostel.owner) !== String(req.user._id)) throw new ApiError(403, "Only the hostel owner can report reviews of their hostel.");
  if (!r.reports.some((x) => String(x.by) === String(req.user._id))) r.reports.push({ by: req.user._id, reason: String(req.body.reason || "").slice(0, 300) });
  await r.save();
  const admins = await User.find({ role: ROLES.ADMIN }).select("_id");
  await notify(admins.map((a) => a._id), { type: "review_reported", title: "Review reported", message: `A review of ${hostel.name} was reported.`, link: "/admin/moderation", email: false });
  res.json({ message: "Reported to platform admins for moderation." });
});

/* ================= NOTIFICATIONS ================= */
exports.listNotifications = asyncHandler(async (req, res) => {
  const [items, unread] = await Promise.all([Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50), Notification.countDocuments({ user: req.user._id, read: false })]);
  res.json({ notifications: items, unread });
});
exports.markRead = asyncHandler(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
  res.json({ message: "Marked as read." });
});
exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: "All notifications marked as read." });
});

/* ================= ANNOUNCEMENTS ================= */
exports.createAnnouncement = asyncHandler(async (req, res) => {
  const base = { ...req.body, createdBy: req.user._id };
  const isAdmin = req.user.role === ROLES.ADMIN;
  const a = await Announcement.create(isAdmin ? { ...base, scope: "platform" } : { ...base, scope: "hostel", hostel: req.hostel._id, isAd: false });
  if (!isAdmin) {
    const residents = await Resident.find({ hostel: req.hostel._id, status: "active" }).select("user");
    await notify(residents.map((r) => r.user), { type: "announcement", title: a.isEmergency ? `Emergency: ${a.title}` : a.title, message: a.body.slice(0, 200), link: "/student/announcements" });
  }
  await logActivity(req, "announcement.create", "Announcement", a._id, { scope: a.scope }, a.hostel);
  res.status(201).json({ announcement: a });
});
exports.listAnnouncements = asyncHandler(async (req, res) => {
  const now = new Date();
  const notExpired = { $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }] };
  let hostelId = null;
  if (req.user?.role === ROLES.OWNER || req.user?.role === ROLES.RECEPTION) hostelId = (req.user.role === ROLES.OWNER ? (await Hostel.findOne({ owner: req.user._id }))?._id : req.user.hostel);
  if (req.user?.role === ROLES.STUDENT) hostelId = (await Resident.findOne({ user: req.user._id, status: "active" }))?.hostel;
  const scopeFilter = req.user?.role === ROLES.ADMIN ? {} : { $or: [{ scope: "platform" }, ...(hostelId ? [{ hostel: hostelId }] : [])] };
  const list = await Announcement.find({ $and: [scopeFilter, notExpired] }).sort({ isEmergency: -1, createdAt: -1 }).limit(60).populate("hostel", "name");
  res.json({ announcements: list });
});
exports.publicAnnouncements = asyncHandler(async (req, res) => {
  const now = new Date();
  res.json({ announcements: await Announcement.find({ scope: "platform", $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }] }).sort({ createdAt: -1 }).limit(5).select("-createdBy") });
});
exports.deleteAnnouncement = asyncHandler(async (req, res) => {
  const a = await Announcement.findById(req.params.id);
  if (!a) throw new ApiError(404, "Announcement not found.");
  const own = req.user.role === ROLES.ADMIN || (a.hostel && req.hostel && String(a.hostel) === String(req.hostel._id));
  if (!own) throw new ApiError(403, "You cannot delete this announcement.");
  await a.deleteOne();
  res.json({ message: "Announcement deleted." });
});
exports.recomputeRating = recomputeRating;
