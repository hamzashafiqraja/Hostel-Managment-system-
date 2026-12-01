const { ActivityLog } = require("../models");

// Fire-and-forget audit log. Never blocks or fails the request.
async function logActivity(req, action, entity, entityId, meta = {}, hostel) {
  try {
    await ActivityLog.create({
      actor: req.user?._id, actorRole: req.user?.role, action, entity, entityId, hostel, meta,
      ip: req.ip,
    });
  } catch (e) { console.error("activity log failed:", e.message); }
}
module.exports = logActivity;
