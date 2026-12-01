const env = require("./config/env");
const connectDB = require("./config/db");
const app = require("./app");
const { startJobs } = require("./jobs/cron");
const { ensureAdmin, ensureFacilities } = require("./utils/seedAdmin");
const storage = require("./utils/storage");

(async () => {
  try {
    await connectDB();
    await ensureFacilities();
    await ensureAdmin();
    if (env.ENABLE_CRON) startJobs();
    app.listen(env.PORT, () => {
      console.log(`API listening on :${env.PORT} (${env.NODE_ENV})`);
      console.log(`Images: ${storage.usingCloudinary ? "Cloudinary" : "local disk (Cloudinary credentials not set)"}`);
      console.log(`Email : ${env.smtpEnabled ? "SMTP configured" : "not configured (notifications are in-app only)"}`);
    });
  } catch (e) {
    console.error("Failed to start:", e.message);
    process.exit(1);
  }
})();
