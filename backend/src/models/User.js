const mongoose = require("mongoose");
const { ROLES } = require("../config/constants");
const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: Object.values(ROLES), required: true, index: true },
  hostel: { type: Schema.Types.ObjectId, ref: "Hostel" }, // reception staff are bound to one hostel
  avatar: { type: String, default: "" },
  cnic: { type: String, select: false, trim: true }, // private: never returned by public APIs
  studentProfile: {
    university: String, department: String, studentId: String,
    guardianName: String, guardianPhone: String, emergencyContact: String,
  },
  favorites: [{ type: Schema.Types.ObjectId, ref: "Hostel" }],
  isActive: { type: Boolean, default: true },
  isDemo: { type: Boolean, default: false },
  lastLogin: Date,
}, { timestamps: true });

userSchema.methods.toSafe = function () {
  const o = this.toObject();
  delete o.passwordHash; delete o.cnic; delete o.__v;
  return o;
};

module.exports = mongoose.model("User", userSchema);
