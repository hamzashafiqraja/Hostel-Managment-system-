const { FeeInvoice, Payment, Resident, Hostel, User } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const invoices = require("../services/invoice.service");
const payments = require("../services/payment.service");
const { streamReceipt } = require("../services/pdf.service");
const { notify } = require("../services/notification.service");
const { ROLES } = require("../config/constants");
const logActivity = require("../utils/activityLogger");

const csv = (rows) => rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, "\"\"")}"`).join(",")).join("\n");

exports.ownerInvoices = asyncHandler(async (req, res) => {
  const f = { hostel: req.hostel._id };
  if (req.query.status) f.status = req.query.status;
  if (req.query.period) f.period = req.query.period;
  const list = await FeeInvoice.find(f).sort({ createdAt: -1 }).limit(500).populate("student", "name phone");
  res.json({ invoices: list });
});

exports.generate = asyncHandler(async (req, res) => {
  const { period, dueDay, ...extras } = req.body;
  const r = await invoices.generateMonthly(req.hostel, { period, dueDay, extras });
  if (r.invoices.length) await notify(r.invoices.map((i) => i.student), { type: "invoice_due", title: "New fee invoice", message: `Your fee invoice for ${r.invoices[0].period} is ready. Due ${r.invoices[0].dueDate.toLocaleDateString("en-PK")}.`, link: "/student/fees" });
  await logActivity(req, "invoice.generate", "FeeInvoice", undefined, { period: period || invoices.periodOf(), created: r.created, skipped: r.skipped }, req.hostel._id);
  res.status(201).json({ created: r.created, skipped: r.skipped });
});

exports.createCustom = asyncHandler(async (req, res) => {
  const resident = await Resident.findOne({ user: req.body.studentId, hostel: req.hostel._id, status: "active" });
  if (!resident) throw new ApiError(404, "That student is not an active resident of your hostel.");
  const total = req.body.items.reduce((a, i) => a + i.amount, 0);
  const inv = await FeeInvoice.create({ invoiceNo: invoices.invoiceNo(), hostel: req.hostel._id, student: resident.user, resident: resident._id, kind: "custom", items: req.body.items, total, dueDate: req.body.dueDate });
  await notify(inv.student, { type: "invoice_due", title: "New invoice", message: `A new invoice of PKR ${total} was issued (${inv.invoiceNo}).`, link: "/student/fees" });
  res.status(201).json({ invoice: inv });
});

exports.voidInvoice = asyncHandler(async (req, res) => {
  const inv = await FeeInvoice.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!inv) throw new ApiError(404, "Invoice not found.");
  if (inv.paidAmount > 0) throw new ApiError(409, "This invoice already has verified payments and cannot be voided.");
  inv.status = "void"; await inv.save();
  await logActivity(req, "invoice.void", "FeeInvoice", inv._id, {}, req.hostel._id);
  res.json({ invoice: inv });
});

exports.myInvoices = asyncHandler(async (req, res) => {
  res.json({ invoices: await FeeInvoice.find({ student: req.user._id, status: { $ne: "void" } }).sort({ createdAt: -1 }).populate("hostel", "name") });
});

exports.createPayment = asyncHandler(async (req, res) => {
  const p = await payments.recordPayment({ ...req.body, actor: req.user });
  await logActivity(req, "payment.create", "Payment", p._id, { amount: p.amount, method: p.method, status: p.status }, p.hostel);
  res.status(201).json({ payment: p });
});

exports.myPayments = asyncHandler(async (req, res) => {
  res.json({ payments: await Payment.find({ student: req.user._id }).sort({ createdAt: -1 }).populate("invoice", "invoiceNo period items total").populate("hostel", "name") });
});

exports.ownerPayments = asyncHandler(async (req, res) => {
  const f = { hostel: req.hostel._id };
  if (req.query.status) f.status = req.query.status;
  res.json({ payments: await Payment.find(f).sort({ createdAt: -1 }).limit(500).populate("student", "name phone").populate("invoice", "invoiceNo period") });
});

exports.decide = asyncHandler(async (req, res) => {
  const p = await payments.decidePayment(req.params.id, req.body.decision, req.user, req.body.note);
  await logActivity(req, `payment.${req.body.decision}`, "Payment", p._id, { amount: p.amount }, p.hostel);
  res.json({ payment: p });
});

exports.receipt = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, "Payment not found.");
  const hostel = await Hostel.findById(payment.hostel);
  const allowed = req.user.role === ROLES.ADMIN || String(payment.student) === String(req.user._id) || String(hostel.owner) === String(req.user._id);
  if (!allowed) throw new ApiError(403, "You cannot download this receipt.");
  if (payment.status !== "verified" || !payment.receiptNo) throw new ApiError(409, "A receipt is only available once the payment is verified.");
  const [invoice, student] = await Promise.all([FeeInvoice.findById(payment.invoice), User.findById(payment.student)]);
  streamReceipt(res, { payment, invoice, hostel, student });
});

/* ---------- reports ---------- */
exports.financialReport = asyncHandler(async (req, res) => {
  const hostel = req.hostel._id;
  const [monthly, outstanding, byMethod, pending] = await Promise.all([
    Payment.aggregate([{ $match: { hostel, status: "verified" } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } }, collected: { $sum: "$amount" }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    FeeInvoice.aggregate([{ $match: { hostel, status: { $in: ["unpaid", "partial", "overdue"] } } }, { $group: { _id: "$status", due: { $sum: { $subtract: ["$total", "$paidAmount"] } }, count: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { hostel, status: "verified" } }, { $group: { _id: "$method", total: { $sum: "$amount" } } }]),
    Payment.countDocuments({ hostel, status: "pending" }),
  ]);
  const report = { monthly: monthly.map((m) => ({ month: m._id, collected: m.collected, payments: m.count })), outstanding, byMethod, pendingVerification: pending };
  if (req.query.format === "csv") {
    res.setHeader("Content-Type", "text/csv"); res.setHeader("Content-Disposition", "attachment; filename=financial-report.csv");
    return res.send(csv([["Month", "Collected (PKR)", "Payments"], ...report.monthly.map((m) => [m.month, m.collected, m.payments])]));
  }
  res.json(report);
});

exports.occupancyReport = asyncHandler(async (req, res) => {
  const { Room, Bed } = require("../models");
  const [rooms, beds] = await Promise.all([Room.find({ hostel: req.hostel._id }).sort({ roomNumber: 1 }).lean(), Bed.find({ hostel: req.hostel._id }).lean()]);
  const rows = rooms.map((r) => { const rb = beds.filter((b) => String(b.room) === String(r._id)); return { room: r.roomNumber, type: r.type, total: rb.length, occupied: rb.filter((b) => b.status === "occupied").length, reserved: rb.filter((b) => b.status === "reserved").length, available: rb.filter((b) => b.status === "available").length, maintenance: rb.filter((b) => b.status === "maintenance").length }; });
  const totals = rows.reduce((a, r) => ({ total: a.total + r.total, occupied: a.occupied + r.occupied, reserved: a.reserved + r.reserved, available: a.available + r.available }), { total: 0, occupied: 0, reserved: 0, available: 0 });
  if (req.query.format === "csv") {
    res.setHeader("Content-Type", "text/csv"); res.setHeader("Content-Disposition", "attachment; filename=occupancy-report.csv");
    return res.send(csv([["Room", "Type", "Beds", "Occupied", "Reserved", "Available", "Maintenance"], ...rows.map((r) => [r.room, r.type, r.total, r.occupied, r.reserved, r.available, r.maintenance])]));
  }
  res.json({ rooms: rows, totals, occupancyRate: totals.total ? Math.round((totals.occupied / totals.total) * 100) : 0 });
});

exports.residentsCsv = asyncHandler(async (req, res) => {
  const list = await Resident.find({ hostel: req.hostel._id }).populate("user", "name phone email studentProfile").populate("room", "roomNumber").populate("bed", "label").sort({ createdAt: -1 });
  res.setHeader("Content-Type", "text/csv"); res.setHeader("Content-Disposition", "attachment; filename=residents.csv");
  res.send(csv([["Name", "Phone", "Email", "University", "Room", "Bed", "Check-in", "Status", "Monthly rent"], ...list.map((r) => [r.user?.name, r.user?.phone, r.user?.email, r.user?.studentProfile?.university, r.room?.roomNumber, r.bed?.label, r.checkIn?.toISOString().slice(0, 10), r.status, r.monthlyRent])]));
});
