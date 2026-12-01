const cron = require("node-cron");
const { FeeInvoice } = require("../models");
const { releaseExpiredReservations } = require("../services/availability.service");
const { notify } = require("../services/notification.service");

function startJobs() {
  // Every minute: release seats whose temporary hold has expired.
  cron.schedule("* * * * *", () => releaseExpiredReservations(true).catch((e) => console.error("release job:", e.message)));

  // Daily 09:00: flag overdue invoices and send due-date reminders (at most once a day per invoice).
  cron.schedule("0 9 * * *", async () => {
    try {
      const now = new Date();
      await FeeInvoice.updateMany({ status: { $in: ["unpaid", "partial"] }, dueDate: { $lt: now } }, { $set: { status: "overdue" } });
      const soon = new Date(now.getTime() + 3 * 864e5);
      const due = await FeeInvoice.find({
        status: { $in: ["unpaid", "partial", "overdue"] },
        dueDate: { $lt: soon },
        $or: [{ lastReminderAt: { $exists: false } }, { lastReminderAt: { $lt: new Date(now.getTime() - 864e5) } }],
      }).limit(1000);
      for (const inv of due) {
        const overdue = inv.dueDate < now;
        await notify(inv.student, {
          type: "payment_due", title: overdue ? "Fee overdue" : "Fee due soon",
          message: `Invoice ${inv.invoiceNo}: PKR ${inv.total - inv.paidAmount} ${overdue ? "was due on" : "is due on"} ${inv.dueDate.toLocaleDateString("en-PK")}.`,
          link: "/student/fees",
        });
        inv.lastReminderAt = now;
        await inv.save();
      }
    } catch (e) { console.error("reminder job:", e.message); }
  });
}

module.exports = { startJobs };
