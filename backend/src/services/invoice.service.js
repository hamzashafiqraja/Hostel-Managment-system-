const crypto = require("crypto");
const { FeeInvoice, Payment, Resident, Hostel, Booking } = require("../models");
const { ApiError } = require("../utils/ApiError");

const invoiceNo = (prefix = "INV") => {
  const d = new Date();
  return `${prefix}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};

const periodOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

async function createInitialInvoice(booking, hostel, room) {
  const items = [];
  if (hostel.fees.admissionFee > 0) items.push({ label: "Admission fee", amount: hostel.fees.admissionFee });
  if (hostel.fees.securityDeposit > 0) items.push({ label: "Security deposit (refundable)", amount: hostel.fees.securityDeposit });
  items.push({ label: `First month rent (room ${room.roomNumber})`, amount: room.rentPerBed });
  const total = items.reduce((a, i) => a + i.amount, 0);
  return FeeInvoice.create({
    invoiceNo: invoiceNo("ADM"), hostel: hostel._id, student: booking.student, booking: booking._id, kind: "initial",
    items, total, status: total === 0 ? "paid" : "unpaid", paidAmount: total === 0 ? 0 : 0,
    dueDate: booking.reservedUntil || new Date(Date.now() + 3 * 864e5),
  });
}

/** Generates monthly invoices for every active resident (skips those that already have one). */
async function generateMonthly(hostel, { period = periodOf(), extras = {}, dueDay = 10 } = {}) {
  if (!/^\d{4}-\d{2}$/.test(period)) throw new ApiError(400, "Period must look like 2026-12.");
  const [y, m] = period.split("-").map(Number);
  const dueDate = new Date(y, m - 1, Math.min(Math.max(dueDay, 1), 28), 23, 59, 59);
  const residents = await Resident.find({ hostel: hostel._id, status: "active" });
  let created = 0, skipped = 0;
  const createdFor = [];
  for (const r of residents) {
    const items = [{ label: "Monthly room rent", amount: r.monthlyRent }];
    if (r.messSubscribed && hostel.fees.messFee > 0) items.push({ label: "Mess charges", amount: hostel.fees.messFee });
    if (extras.electricity > 0) items.push({ label: "Electricity charges", amount: extras.electricity });
    if (extras.laundry > 0) items.push({ label: "Laundry charges", amount: extras.laundry });
    if (extras.other > 0) items.push({ label: extras.otherLabel || "Other charges", amount: extras.other });
    const total = items.reduce((a, i) => a + i.amount, 0);
    try {
      const inv = await FeeInvoice.create({ invoiceNo: invoiceNo(), hostel: hostel._id, student: r.user, resident: r._id, kind: "monthly", period, items, total, dueDate });
      created++; createdFor.push(inv);
    } catch (e) { if (e.code === 11000) skipped++; else throw e; }
  }
  return { created, skipped, invoices: createdFor };
}

/** Recomputes paid amount/status from VERIFIED payments only. Auto-confirms booking when the admission invoice is fully paid. */
async function recalcInvoice(invoiceId) {
  const inv = await FeeInvoice.findById(invoiceId);
  if (!inv || inv.status === "void") return inv;
  const agg = await Payment.aggregate([{ $match: { invoice: inv._id, status: "verified" } }, { $group: { _id: null, sum: { $sum: "$amount" } } }]);
  inv.paidAmount = agg[0]?.sum || 0;
  if (inv.paidAmount >= inv.total) inv.status = "paid";
  else if (inv.paidAmount > 0) inv.status = inv.dueDate < new Date() ? "overdue" : "partial";
  else inv.status = inv.dueDate < new Date() ? "overdue" : "unpaid";
  await inv.save();
  if (inv.kind === "initial" && inv.status === "paid" && inv.booking) {
    const b = await Booking.findById(inv.booking);
    if (b && b.status === "awaiting_payment") {
      const { changeStatus } = require("./booking.service");
      await changeStatus(b, "confirmed", { actor: null, note: "Admission payment verified" });
    }
  }
  return inv;
}

module.exports = { invoiceNo, periodOf, createInitialInvoice, generateMonthly, recalcInvoice };
