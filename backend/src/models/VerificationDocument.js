const mongoose = require("mongoose");
const { Schema } = mongoose;

const docSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
  docType: { type: String, enum: ["owner_cnic", "ownership_proof", "authorization_letter", "registration_license", "hostel_photo", "other"], required: true },
  originalName: String,
  mimeType: String,
  size: Number,
  storage: { type: String, enum: ["local", "cloudinary"], required: true },
  path: String, // local relative path or cloudinary public id (private/authenticated, never public)
  status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
  reviewNote: String,
  reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

module.exports = mongoose.model("VerificationDocument", docSchema);
