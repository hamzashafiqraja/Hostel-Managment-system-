const mongoose = require("mongoose");
const { Schema } = mongoose;

const messMenuSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
  dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday
  breakfast: { type: String, default: "" },
  lunch: { type: String, default: "" },
  dinner: { type: String, default: "" },
  timings: { breakfast: String, lunch: String, dinner: String },
}, { timestamps: true });

messMenuSchema.index({ hostel: 1, dayOfWeek: 1 }, { unique: true });
module.exports = mongoose.model("MessMenu", messMenuSchema);
