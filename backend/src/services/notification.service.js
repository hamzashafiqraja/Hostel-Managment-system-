const nodemailer = require("nodemailer");
const env = require("../config/env");
const { Notification, User } = require("../models");

let transporter = null;
function getTransport() {
  if (!env.smtpEnabled) return null;
  if (!transporter) transporter = nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } });
  return transporter;
}

/**
 * Creates an in-app notification and (optionally) sends an email.
 * Email status is recorded honestly: "skipped_not_configured" when SMTP is not set up.
 * Never throws: a notification failure must not break the business action.
 */
async function notify(userIds, { type, title, message = "", link, email = true }) {
  try {
    const ids = [...new Set([].concat(userIds).filter(Boolean).map(String))];
    if (!ids.length) return;
    const users = await User.find({ _id: { $in: ids } }).select("email name");
    for (const u of users) {
      let emailStatus = "not_requested";
      if (email) {
        const t = getTransport();
        if (!t) emailStatus = "skipped_not_configured";
        else {
          try {
            await t.sendMail({ from: env.MAIL_FROM, to: u.email, subject: title, text: `Hello ${u.name},\n\n${message}\n\n${link ? env.CLIENT_URL[0] + link : ""}\n\n— Mirpur Hostels` });
            emailStatus = "sent";
          } catch (e) { emailStatus = "failed"; console.error("email failed:", e.message); }
        }
      }
      await Notification.create({ user: u._id, type, title, message, link, emailStatus });
    }
  } catch (e) { console.error("notify failed:", e.message); }
}

module.exports = { notify };
