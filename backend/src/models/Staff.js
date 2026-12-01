const mongoose = require("mongoose");
const { Schema } = mongoose;

const staffSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true, index: true },
  title: { type: String, default: "Reception" },
  permissions: { type: [String], default: ["visitors", "residents:view", "announcements:view"] },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

module.exports = mongoose.model("Staff", staffSchema);
