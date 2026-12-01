const mongoose = require("mongoose");
const { BOOKING } = require("../config/constants");
const { Schema } = mongoose;

const bookingSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  room: { type: Schema.Types.ObjectId, ref: "Room", required: true },
  bed: { type: Schema.Types.ObjectId, ref: "Bed", required: true },
  status: { type: String, enum: Object.values(BOOKING), default: BOOKING.PENDING, index: true },
  active: { type: Boolean, default: true }, // true while the booking holds / occupies a bed
  message: { type: String, maxlength: 1000 },
  moveInDate: Date,
  expectedCheckOut: Date,
  reservedUntil: Date,
  initialInvoice: { type: Schema.Types.ObjectId, ref: "FeeInvoice" },
  ownerNote: String,
  history: [{ status: String, by: { type: Schema.Types.ObjectId, ref: "User" }, byRole: String, note: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true });

// DATABASE-LEVEL SAFEGUARDS against double booking:
//  1. a bed can have at most one active booking
//  2. a student can have at most one active booking
bookingSchema.index({ bed: 1 }, { unique: true, partialFilterExpression: { active: true }, name: "one_active_booking_per_bed" });
bookingSchema.index({ student: 1 }, { unique: true, partialFilterExpression: { active: true }, name: "one_active_booking_per_student" });
bookingSchema.index({ hostel: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);
