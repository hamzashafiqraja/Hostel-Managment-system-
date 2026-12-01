const mongoose = require("mongoose");
const { ROOM_TYPES } = require("../config/constants");
const { Schema } = mongoose;

const roomSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  roomNumber: { type: String, required: true, trim: true },
  type: { type: String, enum: ROOM_TYPES, required: true },
  bedCount: { type: Number, required: true, min: 1, max: 12 },
  rentPerBed: { type: Number, required: true, min: 0 },
  bathroom: { type: String, enum: ["attached", "shared"], default: "shared" },
  hasAC: { type: Boolean, default: false },
  facilities: [String],
  images: [{ url: String, publicId: String }],
  status: { type: String, enum: ["active", "maintenance"], default: "active" },
}, { timestamps: true });

roomSchema.index({ hostel: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model("Room", roomSchema);
