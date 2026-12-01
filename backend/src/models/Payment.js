const mongoose = require("mongoose");
const { Schema } = mongoose;

const paymentSchema = new Schema({
  receiptNo: { type: String, unique: true, sparse: true },
  invoice: { type: Schema.Types.ObjectId, ref: "FeeInvoice", required: true, index: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ["cash", "bank_transfer", "online"], required: true },
  // "verified" is only ever set by the hostel owner/staff or a verified gateway callback.
  status: { type: String, enum: ["pending", "verified", "rejected"], default: "pending", index: true },
  reference: String, // bank transaction id etc.
  note: String,
  paidAt: { type: Date, default: Date.now },
  recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
  verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
  verifiedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model("Payment", paymentSchema);
