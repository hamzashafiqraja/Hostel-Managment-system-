const mongoose = require("mongoose");
const { Schema } = mongoose;

const invoiceSchema = new Schema({
  invoiceNo: { type: String, required: true, unique: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  resident: { type: Schema.Types.ObjectId, ref: "Resident" },
  booking: { type: Schema.Types.ObjectId, ref: "Booking" },
  kind: { type: String, enum: ["initial", "monthly", "custom"], default: "monthly" },
  period: { type: String }, // YYYY-MM for monthly invoices
  items: [{ label: String, amount: { type: Number, min: 0 } }],
  total: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0 },
  status: { type: String, enum: ["unpaid", "partial", "paid", "overdue", "void"], default: "unpaid", index: true },
  dueDate: { type: Date, required: true },
  lastReminderAt: Date,
}, { timestamps: true });

invoiceSchema.index({ resident: 1, period: 1, kind: 1 }, { unique: true, partialFilterExpression: { kind: "monthly" } });

module.exports = mongoose.model("FeeInvoice", invoiceSchema);
