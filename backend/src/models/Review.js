const mongoose = require("mongoose");
const { Schema } = mongoose;
const rating = { type: Number, min: 1, max: 5, required: true };

const reviewSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  ratings: { cleanliness: rating, security: rating, food: rating, facilities: rating, staff: rating, value: rating },
  overall: Number,
  comment: { type: String, maxlength: 1500, default: "" },
  ownerResponse: { message: String, at: Date },
  reports: [{ by: { type: Schema.Types.ObjectId, ref: "User" }, reason: String, at: { type: Date, default: Date.now } }],
  status: { type: String, enum: ["visible", "hidden"], default: "visible", index: true },
}, { timestamps: true });

reviewSchema.index({ hostel: 1, student: 1 }, { unique: true });
module.exports = mongoose.model("Review", reviewSchema);
