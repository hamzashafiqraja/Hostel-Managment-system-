const mongoose = require("mongoose");
const { Schema } = mongoose;

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, default: "" },
  link: String,
  read: { type: Boolean, default: false },
  emailStatus: { type: String, enum: ["not_requested", "sent", "skipped_not_configured", "failed"], default: "not_requested" },
}, { timestamps: true });

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
module.exports = mongoose.model("Notification", notificationSchema);
