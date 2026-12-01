require("dotenv").config();

const num = (v, d) => (v === undefined || v === "" ? d : Number(v));

const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: num(process.env.PORT, 5000),
  MONGO_URI: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/mirpur_hostel",
  JWT_SECRET: process.env.JWT_SECRET || "dev-only-secret-change-me",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  CLIENT_URL: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim()),
  PUBLIC_API_URL: process.env.PUBLIC_API_URL || "",
  ADMIN_NAME: process.env.ADMIN_NAME || "Platform Admin",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || "",
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || "",
  SMTP_HOST: process.env.SMTP_HOST || "",
  SMTP_PORT: num(process.env.SMTP_PORT, 587),
  SMTP_USER: process.env.SMTP_USER || "",
  SMTP_PASS: process.env.SMTP_PASS || "",
  MAIL_FROM: process.env.MAIL_FROM || "Mirpur Hostels <no-reply@example.com>",
  // How long a seat is held while an application waits for the owner to respond.
  PENDING_HOLD_HOURS: num(process.env.PENDING_HOLD_HOURS, 48),
  // How long a seat is held after the owner accepts, until payment is verified.
  RESERVATION_HOURS: num(process.env.RESERVATION_HOURS, 72),
  ENABLE_CRON: (process.env.ENABLE_CRON || "true") === "true",
};

env.cloudinaryEnabled = !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
env.smtpEnabled = !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

if (env.NODE_ENV === "production" && (env.JWT_SECRET === "dev-only-secret-change-me" || env.JWT_SECRET.length < 32)) {
  throw new Error("JWT_SECRET must be set to a random string of at least 32 characters in production.");
}

module.exports = env;
