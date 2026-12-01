const mongoose = require("mongoose");
const { Schema } = mongoose;

const logSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: "User", index: true },
  actorRole: String,
  action: { type: String, required: true, index: true },
  entity: String,
  entityId: Schema.Types.ObjectId,
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", index: true },
  meta: Schema.Types.Mixed,
  ip: String,
}, { timestamps: { createdAt: true, updatedAt: false } });

logSchema.index({ createdAt: -1 });
module.exports = mongoose.model("ActivityLog", logSchema);
