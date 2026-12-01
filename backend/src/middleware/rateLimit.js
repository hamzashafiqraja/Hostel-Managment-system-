const rateLimit = require("express-rate-limit");
const skip = () => process.env.NODE_ENV === "test";

const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, skip, message: { message: "Too many requests. Please slow down." } });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: process.env.NODE_ENV === "production" ? 30 : 300, standardHeaders: true, legacyHeaders: false, skip, message: { message: "Too many sign-in attempts. Try again in a few minutes." } });

module.exports = { apiLimiter, authLimiter };
