const mongoose = require("mongoose");
const { Schema } = mongoose;

const visitorSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true },
  cnic: { type: String, select: false }, // only when necessary; hidden unless explicitly requested by staff
  purpose: { type: String, required: true },
  resident: { type: Schema.Types.ObjectId, ref: "Resident" },
  residentName: String,
  checkInAt: { type: Date, default: Date.now },
  checkOutAt: Date,
  status: { type: String, enum: ["pending", "approved", "rejected", "checked_out"], default: "pending", index: true },
  recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

visitorSchema.index({ hostel: 1, createdAt: -1 });
module.exports = mongoose.model("Visitor", visitorSchema);
