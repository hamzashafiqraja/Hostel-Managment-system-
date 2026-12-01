const mongoose = require("mongoose");
const { COMPLAINT_CATEGORIES, COMPLAINT_STATUS } = require("../config/constants");
const { Schema } = mongoose;

const complaintSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  kind: { type: String, enum: ["complaint", "maintenance", "feedback"], default: "complaint" },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, required: true, maxlength: 2000 },
  category: { type: String, enum: COMPLAINT_CATEGORIES, required: true },
  image: { url: String, publicId: String },
  status: { type: String, enum: COMPLAINT_STATUS, default: "submitted", index: true },
  responses: [{ by: { type: Schema.Types.ObjectId, ref: "User" }, byName: String, message: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true });

module.exports = mongoose.model("Complaint", complaintSchema);
