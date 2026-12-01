const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User, Hostel } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { ROLES } = require("../config/constants");

const signToken = (user) => jwt.sign({ id: user._id, role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

async function resolveUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, env.JWT_SECRET); } catch { throw new ApiError(401, "Your session has expired. Please sign in again."); }
  const user = await User.findById(payload.id);
  if (!user || !user.isActive) throw new ApiError(401, "This account is not available.");
  return user;
}

// Requires a valid JWT.
const protect = asyncHandler(async (req, res, next) => {
  const user = await resolveUser(req);
  if (!user) throw new ApiError(401, "Please sign in to continue.");
  req.user = user;
  next();
});

// Attaches req.user when a valid token is present but does not require one.
const optionalAuth = asyncHandler(async (req, res, next) => {
  try { req.user = await resolveUser(req); } catch { req.user = null; }
  next();
});

// Role-based access control.
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new ApiError(403, "You do not have permission to do this."));
  next();
};

// Loads the hostel that the signed-in owner owns / reception user works at.
const requireHostel = asyncHandler(async (req, res, next) => {
  let hostel = null;
  if (req.user.role === ROLES.OWNER) hostel = await Hostel.findOne({ owner: req.user._id });
  else if (req.user.role === ROLES.RECEPTION && req.user.hostel) hostel = await Hostel.findById(req.user.hostel);
  if (!hostel) throw new ApiError(404, "No hostel is linked to this account yet.");
  req.hostel = hostel;
  next();
});

module.exports = { protect, optionalAuth, authorize, requireHostel, signToken };
