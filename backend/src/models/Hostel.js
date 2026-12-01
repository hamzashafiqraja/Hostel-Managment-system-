const mongoose = require("mongoose");
const { HOSTEL_TYPES, VERIFICATION } = require("../config/constants");
const { Schema } = mongoose;

const hostelSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, unique: true, index: true },
  description: { type: String, default: "", maxlength: 3000 },
  type: { type: String, enum: HOSTEL_TYPES, required: true, index: true },
  address: { type: String, required: true, trim: true },
  area: { type: String, required: true, trim: true, index: true },
  location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },
  phone: { type: String, required: true },
  whatsapp: { type: String, default: "" },
  email: { type: String, default: "" },
  licenseInfo: { type: String, default: "" }, // owner-declared registration/licence number (NOT verified until admin reviews docs)
  images: [{ url: String, publicId: String, category: { type: String, default: "exterior" } }],
  facilities: [{ type: String }],
  nearbyInstitutions: [{ name: String, walkingMinutes: Number }],
  fees: {
    admissionFee: { type: Number, default: 0, min: 0 },
    securityDeposit: { type: Number, default: 0, min: 0 },
    messFee: { type: Number, default: 0, min: 0 },
    electricity: { type: Number, default: 0, min: 0 },
    laundry: { type: Number, default: 0, min: 0 },
    other: { type: Number, default: 0, min: 0 },
  },
  rules: { type: String, default: "" },
  emergencyContacts: [{ label: String, phone: String }],
  reservationHours: { type: Number, default: 72, min: 1, max: 336 },

  verificationStatus: { type: String, enum: VERIFICATION, default: "not_submitted", index: true },
  verificationNote: String,
  verifiedAt: Date,
  // Set by an admin ONLY after reviewing an official registration/licence document.
  officialDocReviewed: { type: Boolean, default: false },

  isActive: { type: Boolean, default: true },
  isFeatured: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  ratingAvg: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  views: { type: Number, default: 0 },
}, { timestamps: true });

hostelSchema.index({ name: "text", address: "text", area: "text", description: "text" });
hostelSchema.index({ isActive: 1, verificationStatus: 1, isDemo: 1 });
hostelSchema.index({ createdAt: -1 });

// A hostel is publicly listed when verified by an admin, or when it is a clearly-labelled demo record.
hostelSchema.statics.publicFilter = function () {
  return {
    isActive: true,
    verificationStatus: { $ne: "suspended" },
    $or: [{ verificationStatus: "verified" }, { isDemo: true }],
  };
};

hostelSchema.virtual("platformVerified").get(function () {
  return this.verificationStatus === "verified" && !this.isDemo;
});

module.exports = mongoose.model("Hostel", hostelSchema);
