import { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Context } from "../../context/context";
import { plural } from "../../lib/plural";

// The reminder time is the person's own clock, so use the browser's time zone, not a fixed one
const istDay = () => new Date().toLocaleDateString("en-CA");
const istTime = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/* Renders nothing. Does two jobs while the site is open:
   1. One gentle in-app nudge a day when a streak is at risk or has lapsed.
   2. A browser notification at the reminder time if the person has not trained yet. */
const ReminderWatcher = () => {
  const { id, token, url, streak } = useContext(Context);
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(null);
  const streakRef = useRef(streak);
  streakRef.current = streak;

  useEffect(() => {
    if (!id || !token) return;
    const load = () =>
      axios
        .get(`${url}/prefs/${id}`, { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => setPrefs(r.data))
        .catch(() => {});
    load();
    window.addEventListener("fn-prefs", load);
    return () => window.removeEventListener("fn-prefs", load);
  }, [id, token, url]);

  // In-app nudge, once per day
  useEffect(() => {
    if (!streak || streak.doneToday || localStorage.getItem("fn-nudge") === istDay()) return;
    let msg = null;
    if (streak.atRisk) {
      msg = `Your ${streak.current}-session streak ends if you skip today. One exercise keeps it.`;
    } else if (streak.current === 0 && streak.total > 0 && streak.daysSince >= 3) {
      msg = `${plural(streak.daysSince, "day")} since your last session. Start again with one exercise.`;
    }
    if (!msg) return;
    localStorage.setItem("fn-nudge", istDay());
    toast(msg, { duration: 7000, icon: "🔥" });
  }, [streak]);

  // Browser notification at the chosen time
  useEffect(() => {
    if (!prefs?.reminder_enabled || typeof Notification === "undefined") return;
    const check = () => {
      const s = streakRef.current;
      if (Notification.permission !== "granted" || !s || s.doneToday) return;
      if (istTime() < prefs.reminder_time || localStorage.getItem("fn-notified") === istDay()) return;
      localStorage.setItem("fn-notified", istDay());
      const n = new Notification("Time to train", {
        body: s.current > 0 ? `Keep your ${s.current}-session streak going.` : "Your workout is waiting. One exercise is enough.",
      });
      n.onclick = () => {
        window.focus();
        navigate("/app/workouts");
      };
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [prefs, navigate]);

  return null;
};

export default ReminderWatcher;
