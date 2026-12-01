const mongoose = require("mongoose");
const { BED_STATUS } = require("../config/constants");
const { Schema } = mongoose;

// One document per physical bed. Seat availability is ALWAYS derived from these documents.
const bedSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
  room: { type: Schema.Types.ObjectId, ref: "Room", required: true },
  label: { type: String, required: true }, // e.g. "B1"
  status: { type: String, enum: BED_STATUS, default: "available" },
  currentBooking: { type: Schema.Types.ObjectId, ref: "Booking" },
  reservedUntil: Date,
}, { timestamps: true });

bedSchema.index({ room: 1, label: 1 }, { unique: true });
bedSchema.index({ hostel: 1, status: 1 });
bedSchema.index({ status: 1, reservedUntil: 1 });

module.exports = mongoose.model("Bed", bedSchema);
