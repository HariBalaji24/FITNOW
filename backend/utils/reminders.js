import nodemailer from "nodemailer";
import { db } from "../database/database.js";
import { computeStats } from "../controller/habitscontroller.js";

const TZ = "Asia/Kolkata";

/* Emails people who asked for a reminder and have not trained yet today.
   Does nothing unless SMTP_HOST is set in .env. */
export function startReminderEmails() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SITE_URL } = process.env;
  if (!SMTP_HOST) {
    console.log("Email reminders are off (SMTP_HOST is not set).");
    return;
  }
  const port = Number(SMTP_PORT) || 465;
  const mail = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });

  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      // "Today" and the reminder time are each person's own, in the time zone saved with their reminder
      const where = (tz) => {
        try {
          return {
            today: now.toLocaleDateString("en-CA", { timeZone: tz }),
            hhmm: now.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }),
          };
        } catch {
          return where(TZ);
        }
      };

      const sql = (tz) =>
        `SELECT p.user_id, p.reminder_time, ${tz}, to_char(p.last_emailed,'YYYY-MM-DD') AS last_emailed, u.email, u.name
         FROM user_prefs p JOIN userdetails u ON u.user_id = p.user_id
         WHERE p.email_enabled`;
      // Before the reminder_tz column exists (npm run db:init), everyone is on IST
      const candidates = await db.query(sql("p.reminder_tz")).catch((err) => (err.code === "42703" ? db.query(sql(`'${TZ}' AS reminder_tz`)) : Promise.reject(err)));
      const due = {
        rows: candidates.rows
          .map((u) => ({ ...u, ...where(u.reminder_tz || TZ) }))
          .filter((u) => u.reminder_time <= u.hhmm && (!u.last_emailed || u.last_emailed < u.today)),
      };

      for (const u of due.rows) {
        const today = u.today;
        const days = await db.query(
          `SELECT DISTINCT to_char(done_on,'YYYY-MM-DD') AS d
           FROM workoutdone WHERE user_id=$1 AND isdone=true`,
          [u.user_id]
        );
        const stats = computeStats(days.rows.map((r) => r.d), today);
        // Mark as handled for today either way, so nobody is emailed twice
        await db.query("UPDATE user_prefs SET last_emailed=$2::date WHERE user_id=$1", [u.user_id, today]);
        if (stats.doneToday) continue;

        const first = (u.name || "").split(" ")[0] || "there";
        const line =
          stats.current > 0
            ? `You are on a ${stats.current}-session streak. Today keeps it going.`
            : "Today is a good day to start again. One exercise is enough.";
        await mail.sendMail({
          from: SMTP_FROM || SMTP_USER,
          to: u.email,
          subject: stats.current > 0 ? `Keep your ${stats.current}-session streak alive` : "Your workout is waiting",
          text: `Hi ${first},\n\n${line}\n\nOpen today's session: ${SITE_URL || "http://localhost:5173"}/app/workouts\n\nTurn these emails off any time in Progress > Reminders.\n\nFitNow`,
        });
      }
    } catch (err) {
      console.error("Reminder run failed:", err.message);
    } finally {
      running = false;
    }
  }

  setInterval(tick, 60 * 1000);
  tick();
  console.log("Email reminders are on.");
}
