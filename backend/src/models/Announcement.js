const mongoose = require("mongoose");
const { Schema } = mongoose;

const announcementSchema = new Schema({
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", index: true }, // empty => platform-wide
  scope: { type: String, enum: ["hostel", "platform"], default: "hostel" },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  body: { type: String, required: true, maxlength: 3000 },
  isEmergency: { type: Boolean, default: false },
  isAd: { type: Boolean, default: false }, // platform advertisements / promotions
  link: String,
  expiresAt: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

announcementSchema.index({ scope: 1, createdAt: -1 });
module.exports = mongoose.model("Announcement", announcementSchema);
