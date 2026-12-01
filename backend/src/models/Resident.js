const mongoose = require("mongoose");
const { Schema } = mongoose;

const residentSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  room: { type: Schema.Types.ObjectId, ref: "Room", required: true },
  bed: { type: Schema.Types.ObjectId, ref: "Bed", required: true },
  booking: { type: Schema.Types.ObjectId, ref: "Booking" },
  status: { type: String, enum: ["active", "checked_out"], default: "active", index: true },
  checkIn: { type: Date, required: true },
  expectedCheckOut: Date,
  actualCheckOut: Date,
  checkoutRequested: { type: Boolean, default: false },
  checkoutRequestNote: String,
  monthlyRent: { type: Number, required: true, min: 0 },
  messSubscribed: { type: Boolean, default: false },
  securityDeposit: { type: Number, default: 0 },
  depositSettlement: { refunded: Number, deducted: Number, note: String, settledAt: Date },
  notes: String,
}, { timestamps: true });

residentSchema.index({ user: 1, status: 1 });
residentSchema.index({ bed: 1 }, { unique: true, partialFilterExpression: { status: "active" }, name: "one_active_resident_per_bed" });

module.exports = mongoose.model("Resident", residentSchema);
