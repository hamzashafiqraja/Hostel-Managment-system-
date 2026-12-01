const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const env = require("./config/env");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/error");
const { apiLimiter } = require("./middleware/rateLimit");
const { PUBLIC_DIR } = require("./utils/storage");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// Allowed browser origins come from CLIENT_URL. Outside production, any localhost / 127.0.0.1 port is also accepted.
const LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use(cors({
  origin: (origin, cb) => {
    const ok = !origin || env.CLIENT_URL.includes(origin) || (env.NODE_ENV !== "production" && LOOPBACK.test(origin));
    cb(ok ? null : new Error("Origin not allowed by CORS"), ok);
  },
  credentials: true,
}));
if (env.NODE_ENV !== "test") app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));
// Public images only. Private verification documents are never served from this folder.
app.use("/uploads", express.static(PUBLIC_DIR, { maxAge: "7d", index: false }));
app.use("/api", apiLimiter, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
