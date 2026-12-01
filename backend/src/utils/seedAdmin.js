const bcrypt = require("bcryptjs");
const env = require("../config/env");
const { User, HostelFacility } = require("../models");
const { ROLES, DEFAULT_FACILITIES } = require("../config/constants");

// Creates the first super admin from environment variables (never from code or a public API).
async function ensureAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.warn("[setup] ADMIN_EMAIL / ADMIN_PASSWORD not set: no super admin will be created.");
    return null;
  }
  const existing = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (existing) return existing;
  const admin = await User.create({
    name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, phone: "0000000000", role: ROLES.ADMIN,
    passwordHash: await bcrypt.hash(env.ADMIN_PASSWORD, 12),
  });
  console.log(`[setup] Super admin created: ${admin.email}`);
  return admin;
}

async function ensureFacilities() {
  if (await HostelFacility.estimatedDocumentCount()) return;
  await HostelFacility.insertMany(DEFAULT_FACILITIES.map(([key, label, category]) => ({ key, label, category })));
}

module.exports = { ensureAdmin, ensureFacilities };
