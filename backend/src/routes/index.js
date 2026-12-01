const router = require("express").Router();
const { z } = require("zod");
const { protect, optionalAuth, authorize, requireHostel } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { imageUpload, docUpload } = require("../middleware/upload");
const { authLimiter } = require("../middleware/rateLimit");
const v = require("../utils/validators");
const { ROLES } = require("../config/constants");

const auth = require("../controllers/auth.controller");
const hostel = require("../controllers/hostel.controller");
const room = require("../controllers/room.controller");
const booking = require("../controllers/booking.controller");
const resident = require("../controllers/resident.controller");
const finance = require("../controllers/finance.controller");
const ops = require("../controllers/ops.controller");
const admin = require("../controllers/admin.controller");

const { ADMIN, OWNER, STUDENT, RECEPTION } = ROLES;
const ownerOnly = [protect, authorize(OWNER), requireHostel];
const ownerOrStaff = [protect, authorize(OWNER, RECEPTION), requireHostel];
const adminOnly = [protect, authorize(ADMIN)];
const idParam = validate(z.object({ id: v.objectId }), "params");
// Owners need their hostel loaded; admins do not.
const hostelIfOwner = (req, res, next) => (req.user.role === OWNER ? requireHostel(req, res, next) : next());

router.get("/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

/* ---------- auth ---------- */
router.post("/auth/register", authLimiter, validate(v.register), auth.register);
router.post("/auth/login", authLimiter, validate(v.login), auth.login);
router.post("/auth/logout", protect, auth.logout);
router.get("/auth/me", protect, auth.me);
router.put("/auth/me", protect, validate(v.updateMe), auth.updateMe);
router.post("/auth/me/avatar", protect, imageUpload.single("avatar"), auth.uploadAvatar);
router.put("/auth/password", protect, validate(v.changePassword), auth.changePassword);

/* ---------- public discovery ---------- */
router.get("/hostels", optionalAuth, hostel.list);
router.get("/hostels/map", hostel.map);
router.get("/hostels/compare", hostel.compare);
router.get("/facilities", hostel.facilities);
router.get("/announcements/public", ops.publicAnnouncements);

/* ---------- my hostel (declared before /hostels/:id) ---------- */
router.get("/hostels/mine/profile", ...ownerOrStaff, hostel.mine);
router.post("/hostels/:id/submit-verification", ...ownerOnly, idParam, hostel.submitVerification);
router.post("/hostels/:id/images", ...ownerOnly, idParam, imageUpload.array("images", 10), hostel.addImages);
router.delete("/hostels/:id/images/:imageId", ...ownerOnly, hostel.deleteImage);
router.get("/hostels/:id/documents", protect, authorize(OWNER, ADMIN), hostelIfOwner, hostel.listDocuments);
router.post("/hostels/:id/documents", ...ownerOnly, idParam, docUpload.single("file"), hostel.uploadDocument);
router.delete("/hostels/:id/documents/:docId", ...ownerOnly, hostel.deleteDocument);
router.get("/documents/:docId/file", protect, authorize(OWNER, ADMIN), hostel.documentFile);
router.put("/hostels/:id", ...ownerOnly, idParam, validate(v.hostelUpdate), hostel.update);
router.delete("/hostels/:id", protect, authorize(OWNER, ADMIN), idParam, hostel.remove);

router.get("/hostels/:id", optionalAuth, hostel.getOne);
router.get("/hostels/:id/rooms", optionalAuth, room.listForHostel);
router.get("/hostels/:id/reviews", optionalAuth, ops.listReviews);
router.get("/hostels/:id/mess", optionalAuth, ops.getMess);
router.put("/hostels/:id/mess", ...ownerOnly, validate(v.messWeek), ops.putMess);
router.post("/hostels/:id/reviews", protect, authorize(STUDENT), idParam, validate(v.reviewCreate), ops.createReview);
router.post("/hostels/:id/rooms", ...ownerOnly, idParam, validate(v.roomCreate), room.create);

/* ---------- rooms & beds ---------- */
router.put("/rooms/:id", ...ownerOnly, idParam, validate(v.roomUpdate), room.update);
router.delete("/rooms/:id", ...ownerOnly, idParam, room.remove);
router.post("/rooms/:id/images", ...ownerOnly, idParam, imageUpload.array("images", 10), room.addImages);
router.delete("/rooms/:id/images/:imageId", ...ownerOnly, room.deleteImage);
router.patch("/beds/:id", ...ownerOnly, idParam, room.setBedStatus);

/* ---------- favorites ---------- */
router.get("/favorites", protect, hostel.listFavorites);
router.post("/favorites/:id", protect, idParam, hostel.addFavorite);
router.delete("/favorites/:id", protect, idParam, hostel.removeFavorite);

/* ---------- bookings ---------- */
router.post("/bookings", protect, authorize(STUDENT), validate(v.bookingCreate), booking.create);
router.get("/bookings/my", protect, authorize(STUDENT), booking.my);
router.get("/owner/bookings", ...ownerOnly, booking.ownerList);
router.get("/bookings/:id", protect, idParam, booking.getOne);
router.patch("/bookings/:id/status", protect, authorize(STUDENT, OWNER, ADMIN), idParam, validate(v.bookingStatus), booking.updateStatus);

/* ---------- residents ---------- */
router.get("/owner/residents", ...ownerOrStaff, resident.list);
router.get("/owner/residents/export", ...ownerOnly, finance.residentsCsv);
router.post("/owner/residents/admit", ...ownerOnly, validate(v.admit), resident.admit);
router.get("/owner/residents/:id", ...ownerOnly, idParam, resident.getOne);
router.patch("/owner/residents/:id", ...ownerOnly, idParam, validate(v.residentUpdate), resident.update);
router.get("/residents/me", protect, authorize(STUDENT), resident.me);
router.post("/residents/me/checkout-request", protect, authorize(STUDENT), validate(v.checkoutRequest), resident.requestCheckout);
router.patch("/residents/me/mess", protect, authorize(STUDENT), resident.toggleMess);

/* ---------- fees & payments ---------- */
router.get("/owner/invoices", ...ownerOnly, finance.ownerInvoices);
router.post("/owner/invoices/generate", ...ownerOnly, validate(v.generateInvoices), finance.generate);
router.post("/owner/invoices", ...ownerOnly, validate(v.customInvoice), finance.createCustom);
router.patch("/owner/invoices/:id/void", ...ownerOnly, idParam, finance.voidInvoice);
router.get("/invoices/my", protect, authorize(STUDENT), finance.myInvoices);
router.post("/payments", protect, authorize(STUDENT, OWNER), validate(v.paymentCreate), finance.createPayment);
router.get("/payments/my", protect, authorize(STUDENT), finance.myPayments);
router.get("/owner/payments", ...ownerOnly, finance.ownerPayments);
router.patch("/payments/:id/decision", ...ownerOnly, idParam, validate(v.paymentDecision), finance.decide);
router.get("/payments/:id/receipt", protect, idParam, finance.receipt);
router.get("/owner/reports/financial", ...ownerOnly, finance.financialReport);
router.get("/owner/reports/occupancy", ...ownerOnly, finance.occupancyReport);

/* ---------- mess ---------- */
router.get("/mess/my", protect, authorize(STUDENT), ops.myMess);

/* ---------- complaints ---------- */
router.post("/complaints", protect, authorize(STUDENT), imageUpload.single("image"), validate(v.complaintCreate), ops.createComplaint);
router.get("/complaints", protect, authorize(STUDENT, OWNER, ADMIN), ops.listComplaints);
router.patch("/complaints/:id/status", protect, authorize(OWNER, ADMIN), idParam, validate(v.complaintStatus), ops.updateComplaint);

/* ---------- visitors / reception ---------- */
router.get("/visitors", ...ownerOrStaff, ops.listVisitors);
router.post("/visitors", ...ownerOrStaff, validate(v.visitorCreate), ops.createVisitor);
router.patch("/visitors/:id", ...ownerOrStaff, idParam, validate(v.visitorUpdate), ops.updateVisitor);

/* ---------- staff accounts ---------- */
router.get("/owner/staff", ...ownerOnly, ops.listStaff);
router.post("/owner/staff", ...ownerOnly, validate(v.staffCreate), ops.createStaff);
router.patch("/owner/staff/:id/toggle", ...ownerOnly, idParam, ops.toggleStaff);
router.delete("/owner/staff/:id", ...ownerOnly, idParam, ops.deleteStaff);

/* ---------- reviews ---------- */
router.get("/owner/reviews", ...ownerOnly, ops.ownerReviews);
router.patch("/reviews/:id/respond", ...ownerOnly, idParam, validate(z.object({ message: z.string().trim().min(2).max(800) })), ops.respondReview);
router.post("/reviews/:id/report", ...ownerOnly, idParam, ops.reportReview);

/* ---------- notifications & announcements ---------- */
router.get("/notifications", protect, ops.listNotifications);
router.patch("/notifications/read-all", protect, ops.markAllRead);
router.patch("/notifications/:id/read", protect, idParam, ops.markRead);
router.get("/announcements", protect, ops.listAnnouncements);
router.post("/announcements", protect, authorize(OWNER, ADMIN), hostelIfOwner, validate(v.announcementCreate), ops.createAnnouncement);
router.delete("/announcements/:id", protect, authorize(OWNER, ADMIN), hostelIfOwner, idParam, ops.deleteAnnouncement);

/* ---------- admin ---------- */
router.get("/admin/dashboard", ...adminOnly, admin.dashboard);
router.get("/admin/hostels", ...adminOnly, admin.hostels);
router.get("/admin/hostels/:id", ...adminOnly, idParam, admin.hostelDetail);
router.patch("/admin/hostels/:id/verification", ...adminOnly, idParam, validate(v.verificationDecision), admin.setVerification);
router.patch("/admin/hostels/:id/featured", ...adminOnly, idParam, admin.toggleFeatured);
router.patch("/admin/documents/:id", ...adminOnly, idParam, validate(v.docDecision), admin.reviewDocument);
router.get("/admin/users", ...adminOnly, admin.users);
router.patch("/admin/users/:id/toggle", ...adminOnly, idParam, admin.toggleUser);
router.get("/admin/bookings", ...adminOnly, booking.adminList);
router.get("/admin/logs", ...adminOnly, admin.logs);
router.get("/admin/reviews/reported", ...adminOnly, admin.reportedReviews);
router.patch("/admin/reviews/:id", ...adminOnly, idParam, admin.moderateReview);
router.get("/admin/facilities", ...adminOnly, admin.facilities);
router.post("/admin/facilities", ...adminOnly, validate(v.facilityCreate), admin.createFacility);
router.patch("/admin/facilities/:id/toggle", ...adminOnly, idParam, admin.toggleFacility);
router.delete("/admin/facilities/:id", ...adminOnly, idParam, admin.deleteFacility);

module.exports = router;
