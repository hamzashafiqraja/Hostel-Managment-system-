const mongoose = require("mongoose");
const { Schema } = mongoose;

// Facility catalogue managed by the super admin; hostels reference entries by key.
const facilitySchema = new Schema({
  key: { type: String, required: true, unique: true, lowercase: true, trim: true },
  label: { type: String, required: true, trim: true },
  category: { type: String, default: "general" },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model("HostelFacility", facilitySchema);
