const bcrypt = require("bcryptjs");
const { User, Hostel } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { signToken } = require("../middleware/auth");
const { saveImage, deleteImage } = require("../utils/storage");
const logActivity = require("../utils/activityLogger");
const { notify } = require("../services/notification.service");
const { ROLES } = require("../config/constants");

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

exports.register = asyncHandler(async (req, res) => {
  const { role, hostel: hostelInput, password, ...rest } = req.body;
  if (await User.exists({ email: rest.email.toLowerCase() })) throw new ApiError(409, "An account with this email already exists.");
  const passwordHash = await bcrypt.hash(password, 12);
  if (!rest.cnic) delete rest.cnic;
  const user = await User.create({ ...rest, passwordHash, role });

  let hostel = null;
  if (role === ROLES.OWNER) {
    try {
      const slug = `${slugify(hostelInput.name)}-${Math.random().toString(36).slice(2, 7)}`;
      hostel = await Hostel.create({ ...hostelInput, owner: user._id, slug, reservationHours: 72 });
    } catch (e) { await User.deleteOne({ _id: user._id }); throw e; }
    const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select("_id");
    await notify(admins.map((a) => a._id), { type: "hostel_registered", title: "New hostel registered", message: `${hostel.name} (${hostel.area}) registered and needs verification.`, link: "/admin/hostels" });
  }
  await logActivity({ user, ip: req.ip }, "auth.register", "User", user._id, { role }, hostel?._id);
  res.status(201).json({ token: signToken(user), user: user.toSafe(), hostel });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
  if (!ok) throw new ApiError(401, "Email or password is incorrect.");
  if (!user.isActive) throw new ApiError(403, "This account has been deactivated. Contact support.");
  user.lastLogin = new Date();
  await user.save();
  res.json({ token: signToken(user), user: user.toSafe() });
});

// Tokens are stateless JWTs kept by the client; logout is recorded and the client discards the token.
exports.logout = asyncHandler(async (req, res) => {
  await logActivity(req, "auth.logout", "User", req.user._id);
  res.json({ message: "Signed out." });
});

exports.me = asyncHandler(async (req, res) => {
  const hostelId = req.user.role === ROLES.OWNER ? (await Hostel.findOne({ owner: req.user._id }).select("_id name verificationStatus"))?._id : req.user.hostel;
  res.json({ user: req.user.toSafe(), hostelId });
});

exports.updateMe = asyncHandler(async (req, res) => {
  const { studentProfile, ...rest } = req.body;
  Object.assign(req.user, rest);
  if (studentProfile) req.user.studentProfile = { ...(req.user.studentProfile?.toObject?.() || {}), ...studentProfile };
  await req.user.save();
  res.json({ user: req.user.toSafe() });
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "Choose an image to upload.");
  const old = req.user.avatar;
  const img = await saveImage(req.file, "avatars");
  req.user.avatar = img.url;
  await req.user.save();
  if (old && old.includes("/uploads/")) await deleteImage(`local:${old.split("/").pop()}`);
  res.json({ user: req.user.toSafe() });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw new ApiError(400, "Current password is incorrect.");
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  await user.save();
  await logActivity(req, "auth.password_changed", "User", user._id);
  res.json({ message: "Password updated." });
});
