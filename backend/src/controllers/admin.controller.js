const { User, Hostel, Booking, Bed, Payment, Resident, Review, ActivityLog, HostelFacility, VerificationDocument, Complaint, FeeInvoice } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { notify } = require("../services/notification.service");
const { recomputeRating } = require("./ops.controller");
const { releaseExpiredReservations } = require("../services/availability.service");
const logActivity = require("../utils/activityLogger");
const { ROLES } = require("../config/constants");

exports.dashboard = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();
  const since = new Date(); since.setMonth(since.getMonth() - 11); since.setDate(1); since.setHours(0, 0, 0, 0);
  const [hostelsByStatus, beds, users, bookingsByStatus, revenue, bookingsMonthly, openComplaints, reportedReviews, totalHostels] = await Promise.all([
    Hostel.aggregate([{ $group: { _id: "$verificationStatus", n: { $sum: 1 } } }]),
    Bed.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    User.aggregate([{ $group: { _id: "$role", n: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { status: "verified", paidAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } }, revenue: { $sum: "$amount" } } }, { $sort: { _id: 1 } }]),
    Booking.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, applications: { $sum: 1 }, confirmed: { $sum: { $cond: [{ $in: ["$status", ["confirmed", "checked_in", "checked_out"]] }, 1, 0] } } } }, { $sort: { _id: 1 } }]),
    Complaint.countDocuments({ status: { $in: ["submitted", "in_progress"] } }),
    Review.countDocuments({ "reports.0": { $exists: true }, status: "visible" }),
    Hostel.countDocuments(),
  ]);
  const m = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.n]));
  const hs = m(hostelsByStatus), bd = m(beds), us = m(users), bk = m(bookingsByStatus);
  res.json({
    totals: {
      hostels: totalHostels, verified: hs.verified || 0, pending: hs.pending || 0, suspended: hs.suspended || 0,
      students: us.student || 0, owners: us.owner || 0,
      totalSeats: Object.values(bd).reduce((a, b) => a + b, 0), availableSeats: bd.available || 0, occupiedSeats: bd.occupied || 0, reservedSeats: bd.reserved || 0,
      applications: Object.values(bk).reduce((a, b) => a + b, 0), successfulBookings: (bk.confirmed || 0) + (bk.checked_in || 0) + (bk.checked_out || 0),
      openComplaints, reportedReviews,
    },
    bookingsByStatus: bookingsByStatus.map((b) => ({ status: b._id, count: b.n })),
    monthlyRevenue: revenue.map((r) => ({ month: r._id, revenue: r.revenue })),
    monthlyBookings: bookingsMonthly.map((r) => ({ month: r._id, applications: r.applications, confirmed: r.confirmed })),
  });
});

exports.hostels = asyncHandler(async (req, res) => {
  const f = {};
  if (req.query.status) f.verificationStatus = req.query.status;
  if (req.query.q) f.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const hostels = await Hostel.find(f).sort({ createdAt: -1 }).limit(300).populate("owner", "name email phone");
  const docCounts = await VerificationDocument.aggregate([{ $group: { _id: "$hostel", n: { $sum: 1 } } }]);
  const dc = Object.fromEntries(docCounts.map((d) => [String(d._id), d.n]));
  res.json({ hostels: hostels.map((h) => ({ ...h.toObject(), documentCount: dc[String(h._id)] || 0 })) });
});

exports.hostelDetail = asyncHandler(async (req, res) => {
  const h = await Hostel.findById(req.params.id).populate("owner", "name email phone");
  if (!h) throw new ApiError(404, "Hostel not found.");
  const owner = await User.findById(h.owner._id).select("+cnic");
  const documents = await VerificationDocument.find({ hostel: h._id }).select("-path").sort({ createdAt: -1 });
  await logActivity(req, "admin.view_hostel_private", "Hostel", h._id, {}, h._id);
  res.json({ hostel: h, ownerCnic: owner.cnic, documents });
});

exports.setVerification = asyncHandler(async (req, res) => {
  const h = await Hostel.findById(req.params.id);
  if (!h) throw new ApiError(404, "Hostel not found.");
  const { status, note, officialDocReviewed } = req.body;
  const docs = await VerificationDocument.find({ hostel: h._id });
  if (status === "verified") {
    if (!docs.some((d) => d.docType === "owner_cnic") || !docs.some((d) => ["ownership_proof", "authorization_letter"].includes(d.docType)))
      throw new ApiError(400, "Cannot verify: the owner CNIC and an ownership/authorization document must be uploaded and reviewed.");
  }
  if (officialDocReviewed && !docs.some((d) => d.docType === "registration_license")) throw new ApiError(400, "No registration/licence document has been uploaded, so official registration cannot be marked as reviewed.");
  h.verificationStatus = status; h.verificationNote = note;
  h.officialDocReviewed = status === "verified" ? !!officialDocReviewed : false;
  h.verifiedAt = status === "verified" ? new Date() : undefined;
  if (status === "suspended") h.isFeatured = false;
  await h.save();
  const text = { verified: "Your hostel is now Platform Verified and publicly listed.", rejected: "Your verification was rejected.", suspended: "Your hostel listing was suspended.", pending: "Your hostel is pending verification." }[status];
  await notify(h.owner, { type: "verification_update", title: `Verification: ${status}`, message: `${text}${note ? " Note: " + note : ""}`, link: "/owner/verification" });
  await logActivity(req, `admin.verification.${status}`, "Hostel", h._id, { note, officialDocReviewed: h.officialDocReviewed }, h._id);
  res.json({ hostel: h });
});

exports.reviewDocument = asyncHandler(async (req, res) => {
  const d = await VerificationDocument.findById(req.params.id);
  if (!d) throw new ApiError(404, "Document not found.");
  d.status = req.body.status; d.reviewNote = req.body.reviewNote; d.reviewedBy = req.user._id; await d.save();
  await logActivity(req, `admin.document.${d.status}`, "VerificationDocument", d._id, {}, d.hostel);
  res.json({ document: d });
});

exports.toggleFeatured = asyncHandler(async (req, res) => {
  const h = await Hostel.findById(req.params.id);
  if (!h) throw new ApiError(404, "Hostel not found.");
  h.isFeatured = !h.isFeatured; await h.save();
  await logActivity(req, "admin.featured", "Hostel", h._id, { isFeatured: h.isFeatured }, h._id);
  res.json({ isFeatured: h.isFeatured });
});

exports.users = asyncHandler(async (req, res) => {
  const f = {};
  if (req.query.role) f.role = req.query.role;
  if (req.query.q) { const r = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); f.$or = [{ name: r }, { email: r }]; }
  res.json({ users: await User.find(f).sort({ createdAt: -1 }).limit(300).select("-favorites") });
});
exports.toggleUser = asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, "User not found.");
  if (u.role === ROLES.ADMIN) throw new ApiError(403, "Admin accounts cannot be deactivated here.");
  u.isActive = !u.isActive; await u.save();
  await logActivity(req, u.isActive ? "admin.user.activate" : "admin.user.deactivate", "User", u._id, {});
  res.json({ isActive: u.isActive });
});

exports.logs = asyncHandler(async (req, res) => {
  const f = req.query.action ? { action: new RegExp("^" + String(req.query.action).replace(/[^\w.]/g, "")) } : {};
  res.json({ logs: await ActivityLog.find(f).sort({ createdAt: -1 }).limit(200).populate("actor", "name role") });
});

exports.reportedReviews = asyncHandler(async (req, res) => {
  res.json({ reviews: await Review.find({ "reports.0": { $exists: true } }).sort({ updatedAt: -1 }).populate("student", "name").populate("hostel", "name") });
});
exports.moderateReview = asyncHandler(async (req, res) => {
  const r = await Review.findById(req.params.id);
  if (!r) throw new ApiError(404, "Review not found.");
  const action = req.body.action;
  if (!["hide", "restore", "dismiss"].includes(action)) throw new ApiError(400, "Action must be hide, restore or dismiss.");
  if (action === "hide") r.status = "hidden"; if (action === "restore") r.status = "visible"; if (action === "dismiss") r.reports = [];
  await r.save(); await recomputeRating(r.hostel);
  await logActivity(req, `admin.review.${action}`, "Review", r._id, {}, r.hostel);
  res.json({ review: r });
});

exports.facilities = asyncHandler(async (req, res) => res.json({ facilities: await HostelFacility.find().sort({ category: 1, label: 1 }) }));
exports.createFacility = asyncHandler(async (req, res) => {
  const f = await HostelFacility.create({ ...req.body, category: req.body.category || "general" });
  await logActivity(req, "admin.facility.create", "HostelFacility", f._id, { key: f.key });
  res.status(201).json({ facility: f });
});
exports.toggleFacility = asyncHandler(async (req, res) => {
  const f = await HostelFacility.findById(req.params.id);
  if (!f) throw new ApiError(404, "Facility not found.");
  f.isActive = !f.isActive; await f.save();
  res.json({ facility: f });
});
exports.deleteFacility = asyncHandler(async (req, res) => {
  const f = await HostelFacility.findById(req.params.id);
  if (!f) throw new ApiError(404, "Facility not found.");
  if (await Hostel.exists({ facilities: f.key })) throw new ApiError(409, "Hostels still use this facility. Deactivate it instead of deleting.");
  await f.deleteOne();
  res.json({ message: "Facility deleted." });
});
