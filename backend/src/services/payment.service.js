const crypto = require("crypto");
const { Payment, FeeInvoice, Hostel } = require("../models");
const { ApiError } = require("../utils/ApiError");
const { ROLES } = require("../config/constants");
const { recalcInvoice } = require("./invoice.service");
const { notify } = require("./notification.service");

const receiptNo = () => `RCP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

async function verifyAmountFits(invoice, amount) {
  const remaining = invoice.total - invoice.paidAmount;
  if (amount > remaining) throw new ApiError(400, `Amount exceeds the remaining balance (PKR ${remaining}).`);
}

/**
 * Owners/staff record a payment they actually received (cash or bank transfer) -> verified immediately.
 * Students can only submit a bank-transfer claim -> pending until the owner verifies it.
 * Online gateway payments are not enabled in this deployment and are refused honestly.
 */
async function recordPayment({ invoiceId, amount, method, reference, note, paidAt, actor }) {
  if (method === "online") throw new ApiError(501, "Online payments are not enabled. Pay by cash or bank transfer and ask the hostel to record or verify it.");
  const invoice = await FeeInvoice.findById(invoiceId);
  if (!invoice || invoice.status === "void") throw new ApiError(404, "Invoice not found.");
  const hostel = await Hostel.findById(invoice.hostel);
  const isStudent = actor.role === ROLES.STUDENT;

  if (isStudent) {
    if (String(invoice.student) !== String(actor._id)) throw new ApiError(403, "This is not your invoice.");
    if (method !== "bank_transfer") throw new ApiError(400, "Students can only submit bank-transfer payments. Pay cash directly to the hostel.");
    if (!reference) throw new ApiError(400, "Enter the bank transaction reference.");
  } else {
    const ownsIt = actor.role === ROLES.OWNER && String(hostel.owner) === String(actor._id);
    if (!ownsIt) throw new ApiError(403, "You cannot record payments for this hostel.");
  }
  await verifyAmountFits(invoice, amount);

  const payment = await Payment.create({
    invoice: invoice._id, hostel: invoice.hostel, student: invoice.student, amount, method, reference, note,
    paidAt: paidAt || new Date(), recordedBy: actor._id,
    status: isStudent ? "pending" : "verified",
    ...(isStudent ? {} : { receiptNo: receiptNo(), verifiedBy: actor._id, verifiedAt: new Date() }),
  });

  if (isStudent) {
    await notify(hostel.owner, { type: "payment_submitted", title: "Payment awaiting verification", message: `A student submitted PKR ${amount} (ref ${reference}) for invoice ${invoice.invoiceNo}.`, link: "/owner/fees" });
  } else {
    await recalcInvoice(invoice._id);
    await notify(invoice.student, { type: "payment_recorded", title: "Payment recorded", message: `${hostel.name} recorded your payment of PKR ${amount} (${payment.receiptNo}).`, link: "/student/fees" });
  }
  return payment;
}

async function decidePayment(paymentId, decision, actor, note) {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new ApiError(404, "Payment not found.");
  const hostel = await Hostel.findById(payment.hostel);
  if (String(hostel.owner) !== String(actor._id)) throw new ApiError(403, "You cannot verify payments for this hostel.");
  if (payment.status !== "pending") throw new ApiError(409, "This payment was already reviewed.");
  const invoice = await FeeInvoice.findById(payment.invoice);
  if (decision === "verified") {
    await verifyAmountFits(invoice, payment.amount);
    payment.receiptNo = receiptNo();
  }
  payment.status = decision; payment.verifiedBy = actor._id; payment.verifiedAt = new Date();
  if (note) payment.note = note;
  await payment.save();
  await recalcInvoice(invoice._id);
  await notify(payment.student, decision === "verified"
    ? { type: "payment_recorded", title: "Payment verified", message: `Your payment of PKR ${payment.amount} was verified (${payment.receiptNo}).`, link: "/student/fees" }
    : { type: "payment_rejected", title: "Payment could not be verified", message: `Your payment claim of PKR ${payment.amount} was rejected.${note ? " " + note : ""}`, link: "/student/fees" });
  return payment;
}

module.exports = { recordPayment, decidePayment };
