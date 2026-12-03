import { db } from "../database/database.js";

// ─── Helpers ────────────────────────────────────────────────────────────────────

const TZ = "Asia/Kolkata"; // the rest of the app already works in IST
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const dayNum = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / 86400000);
const fromDayNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const weekStart = (s) => {
  const n = dayNum(s);
  const dow = (new Date(n * 86400000).getUTCDay() + 6) % 7; // Monday = 0
  return n - dow;
};
const num = (v) => (v === "" || v == null ? null : Number(v));

const fail = (res, err, msg = "Something went wrong") => {
  console.error(msg, err);
  res.status(500).json({ message: msg });
};

// ─── Streaks, weekly goal, badges ───────────────────────────────────────────────

/* A streak survives one rest day: sessions up to 2 calendar days apart stay linked. */
const MAX_GAP = 2;

export function computeStats(dates, today) {
  const nums = dates.map(dayNum).sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const n of nums) {
    run = prev !== null && n - prev <= MAX_GAP ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = n;
  }
  const t = dayNum(today);
  const last = nums.length ? nums[nums.length - 1] : null;
  const alive = last !== null && t - last <= MAX_GAP;
  return {
    current: alive ? run : 0,
    longest,
    doneToday: last === t,
    daysSince: last === null ? null : t - last,
    lastActive: last === null ? null : fromDayNum(last),
    // "At risk" = streak is alive, but one more empty day would break it
    atRisk: alive && t - last === MAX_GAP,
  };
}

const BADGES = [
  { id: "first", title: "First rep", desc: "Finish your first exercise", test: (s) => [s.total, 1] },
  { id: "ex10", title: "Warmed up", desc: "Finish 10 exercises", test: (s) => [s.total, 10] },
  { id: "ex50", title: "Regular", desc: "Finish 50 exercises", test: (s) => [s.total, 50] },
  { id: "ex100", title: "Century", desc: "Finish 100 exercises", test: (s) => [s.total, 100] },
  { id: "ex250", title: "Iron habit", desc: "Finish 250 exercises", test: (s) => [s.total, 250] },
  { id: "st3", title: "Hat trick", desc: "3 sessions in a streak", test: (s) => [s.longest, 3] },
  { id: "st7", title: "Full week", desc: "7 sessions in a streak", test: (s) => [s.longest, 7] },
  { id: "st14", title: "Two weeks strong", desc: "14 sessions in a streak", test: (s) => [s.longest, 14] },
  { id: "st30", title: "Unbreakable", desc: "30 sessions in a streak", test: (s) => [s.longest, 30] },
  { id: "wk1", title: "Goal hit", desc: "Hit your weekly goal once", test: (s) => [s.weeksHit, 1] },
  { id: "wk4", title: "Month of goals", desc: "Hit your weekly goal 4 weeks", test: (s) => [s.weeksHit, 4] },
  { id: "sets1", title: "Set logger", desc: "Log your first set", test: (s) => [s.sets, 1] },
  { id: "sets100", title: "Iron ledger", desc: "Log 100 sets", test: (s) => [s.sets, 100] },
  { id: "checkin", title: "Checked in", desc: "Log your body measurements", test: (s) => [s.metrics, 1] },
  { id: "photo", title: "Picture proof", desc: "Add a progress photo", test: (s) => [s.photos, 1] },
  { id: "team", title: "Team player", desc: "Win a group challenge", test: (s) => [s.challenges, 1] },
];

/* Points for everything a person does, and the level they add up to.
   Level n starts at 50 * n * (n - 1) points: 100 for level 2, 300 for 3, 600 for 4... */
const POINTS = { exercise: 10, activeDay: 25, weekGoal: 50, set: 5, measurement: 20, photo: 20 };
const levelStart = (n) => 50 * n * (n - 1);
export function levelFor(xp) {
  let level = 1;
  while (xp >= levelStart(level + 1)) level++;
  return { level, from: levelStart(level), to: levelStart(level + 1) };
}

const getStreak = async (req, res) => {
  const { user_id } = req.params;
  try {
    const today = todayIST();
    const [days, totals, prefs, info, sets, metrics, photos, wins] = await Promise.all([
      db.query(
        `SELECT DISTINCT to_char(done_on, 'YYYY-MM-DD') AS d
         FROM workoutdone WHERE user_id=$1 AND isdone=true ORDER BY d`,
        [user_id]
      ),
      db.query("SELECT COUNT(*)::int AS n FROM workoutdone WHERE user_id=$1 AND isdone=true", [user_id]),
      db.query("SELECT weekly_goal FROM user_prefs WHERE user_id=$1", [user_id]),
      db.query("SELECT frequency FROM personalinfo WHERE user_id=$1", [user_id]),
      db.query("SELECT COUNT(*)::int AS n FROM set_logs WHERE user_id=$1", [user_id]),
      db.query("SELECT COUNT(*)::int AS n FROM body_metrics WHERE user_id=$1", [user_id]),
      db.query("SELECT COUNT(*)::int AS n FROM progress_photos WHERE user_id=$1", [user_id]),
      // Bonus XP from won group challenges. A database without the table yet simply has none.
      db.query("SELECT COUNT(*)::int AS n, COALESCE(SUM(xp),0)::int AS xp FROM challenge_awards WHERE user_id=$1", [user_id]).catch(() => ({ rows: [{ n: 0, xp: 0 }] })),
    ]);

    const dates = days.rows.map((r) => r.d);
    const streak = computeStats(dates, today);

    const freq = Number(info.rows[0]?.frequency);
    const goal = prefs.rows[0]?.weekly_goal ?? (freq >= 1 && freq <= 7 ? freq : 4);

    const byWeek = {};
    for (const d of dates) {
      const w = weekStart(d);
      byWeek[w] = (byWeek[w] || 0) + 1;
    }
    const thisWeek = weekStart(today);
    const weeksHit = Object.values(byWeek).filter((c) => c >= goal).length;
    const week = Array.from({ length: 7 }, (_, i) => {
      const iso = fromDayNum(thisWeek + i);
      return { date: iso, done: dates.includes(iso), today: iso === today, future: thisWeek + i > dayNum(today) };
    });

    const stats = {
      total: totals.rows[0].n,
      longest: streak.longest,
      weeksHit,
      sets: sets.rows[0].n,
      metrics: metrics.rows[0].n,
      photos: photos.rows[0].n,
      challenges: wins.rows[0].n,
    };
    const badges = BADGES.map((b) => {
      const [have, need] = b.test(stats);
      return { id: b.id, title: b.title, desc: b.desc, earned: have >= need, have: Math.min(have, need), need };
    });

    const xp =
      stats.total * POINTS.exercise +
      dates.length * POINTS.activeDay +
      weeksHit * POINTS.weekGoal +
      stats.sets * POINTS.set +
      stats.metrics * POINTS.measurement +
      stats.photos * POINTS.photo +
      wins.rows[0].xp;

    res.json({
      ...streak,
      xp,
      ...levelFor(xp),
      activeDays: dates.length,
      goal,
      weekCount: byWeek[thisWeek] || 0,
      week,
      weeksHit,
      total: stats.total,
      badges,
    });
  } catch (err) {
    fail(res, err, "Could not load your streak");
  }
};

/* Numbers behind the progress dashboard: weight lifted per day for the last 14 days, and this
   week against last week. Only sets the person logged count, so nothing is made up. */
const getOverview = async (req, res) => {
  const { user_id } = req.params;
  try {
    const today = todayIST();
    const t = dayNum(today);
    const from = fromDayNum(t - 13);
    const r = await db.query(
      `SELECT to_char(logged_on,'YYYY-MM-DD') AS on, COALESCE(SUM(weight * reps), 0)::float AS kg, COUNT(*)::int AS sets
       FROM set_logs WHERE user_id=$1 AND logged_on >= $2::date GROUP BY logged_on`,
      [user_id, from]
    );
    const byDay = Object.fromEntries(r.rows.map((x) => [x.on, x]));
    const days = Array.from({ length: 14 }, (_, i) => {
      const iso = fromDayNum(t - 13 + i);
      return { date: iso, kg: Math.round(byDay[iso]?.kg || 0), sets: byDay[iso]?.sets || 0 };
    });
    const ws = weekStart(today);
    const within = (a, b) => days.filter((d) => dayNum(d.date) >= a && dayNum(d.date) <= b);
    const sum = (list, k) => list.reduce((n, d) => n + d[k], 0);
    const thisWeek = within(ws, t);
    const lastWeek = within(ws - 7, ws - 1);
    res.json({
      days,
      weekKg: sum(thisWeek, "kg"),
      prevWeekKg: sum(lastWeek, "kg"),
      weekSets: sum(thisWeek, "sets"),
      prevWeekSets: sum(lastWeek, "sets"),
    });
  } catch (err) {
    fail(res, err, "Could not load your overview");
  }
};

// ─── Preferences: weekly goal + reminders ───────────────────────────────────────

const getPrefs = async (req, res) => {
  try {
    let r;
    try {
      r = await db.query(
        "SELECT weekly_goal, reminder_enabled, reminder_time, email_enabled, reminder_tz FROM user_prefs WHERE user_id=$1",
        [req.params.user_id]
      );
    } catch (err) {
      if (err.code !== "42703") throw err; // reminder_tz not added yet (run npm run db:init): work without it
      r = await db.query("SELECT weekly_goal, reminder_enabled, reminder_time, email_enabled FROM user_prefs WHERE user_id=$1", [req.params.user_id]);
    }
    res.json(
      r.rows[0] || { weekly_goal: null, reminder_enabled: false, reminder_time: "18:00", email_enabled: false, reminder_tz: TZ }
    );
  } catch (err) {
    fail(res, err, "Could not load settings");
  }
};

const savePrefs = async (req, res) => {
  const { weekly_goal, reminder_enabled, reminder_time, email_enabled } = req.body;
  // The reminder time is in the person's own time zone (sent by the browser); anything unknown falls back to IST
  const tz = (() => {
    try {
      return new Intl.DateTimeFormat("en-GB", { timeZone: String(req.body.reminder_tz) }).resolvedOptions().timeZone;
    } catch {
      return TZ;
    }
  })();
  const goal = weekly_goal == null ? null : Number(weekly_goal);
  if (goal !== null && !(Number.isInteger(goal) && goal >= 1 && goal <= 7)) {
    return res.status(400).json({ message: "Weekly goal must be 1 to 7" });
  }
  if (reminder_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder_time)) {
    return res.status(400).json({ message: "Reminder time must look like 18:30" });
  }
  try {
    try {
      await db.query(
        `INSERT INTO user_prefs (user_id, weekly_goal, reminder_enabled, reminder_time, email_enabled, reminder_tz)
         VALUES ($1, $2, $3, COALESCE($4, '18:00'), $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
           weekly_goal=$2, reminder_enabled=$3, reminder_time=COALESCE($4, user_prefs.reminder_time), email_enabled=$5, reminder_tz=$6`,
        [req.params.user_id, goal, !!reminder_enabled, reminder_time || null, !!email_enabled, tz]
      );
    } catch (err) {
      if (err.code !== "42703") throw err; // reminder_tz not added yet: save the rest
      await db.query(
        `INSERT INTO user_prefs (user_id, weekly_goal, reminder_enabled, reminder_time, email_enabled)
         VALUES ($1, $2, $3, COALESCE($4, '18:00'), $5)
         ON CONFLICT (user_id) DO UPDATE SET
           weekly_goal=$2, reminder_enabled=$3, reminder_time=COALESCE($4, user_prefs.reminder_time), email_enabled=$5`,
        [req.params.user_id, goal, !!reminder_enabled, reminder_time || null, !!email_enabled]
      );
    }
    res.json({ success: true });
  } catch (err) {
    fail(res, err, "Could not save settings");
  }
};

// ─── Set logging ────────────────────────────────────────────────────────────────

/* One call for the whole day: today's sets, last session and best lift per exercise. */
const getSets = async (req, res) => {
  const { user_id } = req.params;
  // Express 5 does not unwrap "exercise[]", which is how axios sends a list, so read both spellings
  const names = [].concat(req.query.exercise || req.query["exercise[]"] || []).filter(Boolean);
  if (names.length === 0) return res.json({});
  try {
    const today = todayIST();
    const rows = await db.query(
      `SELECT id, exercise, set_no, reps, weight, to_char(logged_on,'YYYY-MM-DD') AS on
       FROM set_logs WHERE user_id=$1 AND exercise = ANY($2) ORDER BY logged_on, set_no, id`,
      [user_id, names]
    );
    const out = {};
    for (const n of names) out[n] = { today: [], last: null, best: null };
    // Rows run oldest first, so `last` ends on the most recent earlier session.
    for (const r of rows.rows) {
      const o = out[r.exercise];
      if (r.on === today) o.today.push(r);
      if (!o.best || r.weight > o.best.weight || (r.weight === o.best.weight && r.reps > o.best.reps)) {
        o.best = { weight: r.weight, reps: r.reps, on: r.on };
      }
      if (r.on < today) {
        if (!o.last || o.last.on !== r.on) o.last = { on: r.on, sets: [] };
        o.last.sets.push(r);
      }
    }
    res.json(out);
  } catch (err) {
    fail(res, err, "Could not load your sets");
  }
};

const addSet = async (req, res) => {
  const { user_id } = req.params;
  const exercise = String(req.body.exercise || "").trim().slice(0, 120);
  const reps = Number(req.body.reps);
  const weight = Number(req.body.weight || 0);
  const day = req.body.day == null ? null : Number(req.body.day);
  if (!exercise) return res.status(400).json({ message: "Exercise is missing" });
  if (!Number.isInteger(reps) || reps < 1 || reps > 1000) return res.status(400).json({ message: "Enter reps from 1 to 1000" });
  if (!(weight >= 0 && weight <= 2000)) return res.status(400).json({ message: "Enter a weight from 0 to 2000" });
  try {
    const prev = await db.query(
      "SELECT MAX(weight) AS m FROM set_logs WHERE user_id=$1 AND exercise=$2",
      [user_id, exercise]
    );
    const before = prev.rows[0].m; // null when this is the first ever set
    const r = await db.query(
      `INSERT INTO set_logs (user_id, exercise, day, set_no, reps, weight)
       VALUES ($1, $2, $3,
         (SELECT COUNT(*) + 1 FROM set_logs WHERE user_id=$1 AND exercise=$2
            AND logged_on = (NOW() AT TIME ZONE '${TZ}')::date),
         $4, $5)
       RETURNING id, exercise, set_no, reps, weight`,
      [user_id, exercise, day, reps, weight]
    );
    res.status(201).json({ ...r.rows[0], isPr: weight > 0 && before !== null && weight > before });
  } catch (err) {
    fail(res, err, "Could not save that set");
  }
};

const deleteSet = async (req, res) => {
  try {
    await db.query("DELETE FROM set_logs WHERE id=$1 AND user_id=$2", [req.params.set_id, req.params.user_id]);
    res.json({ success: true });
  } catch (err) {
    fail(res, err, "Could not delete that set");
  }
};

const getRecords = async (req, res) => {
  try {
    const r = await db.query(
      `SELECT DISTINCT ON (exercise) exercise, weight, reps, to_char(logged_on,'YYYY-MM-DD') AS on
       FROM set_logs WHERE user_id=$1 AND weight > 0
       ORDER BY exercise, weight DESC, reps DESC`,
      [req.params.user_id]
    );
    res.json(r.rows.sort((a, b) => b.on.localeCompare(a.on)));
  } catch (err) {
    fail(res, err, "Could not load records");
  }
};

// ─── Body measurements ──────────────────────────────────────────────────────────

const getMetrics = async (req, res) => {
  try {
    const r = await db.query(
      `SELECT id, to_char(logged_on,'YYYY-MM-DD') AS on, weight, waist, chest, hips
       FROM body_metrics WHERE user_id=$1 ORDER BY logged_on`,
      [req.params.user_id]
    );
    res.json(r.rows);
  } catch (err) {
    fail(res, err, "Could not load measurements");
  }
};

const saveMetrics = async (req, res) => {
  const vals = ["weight", "waist", "chest", "hips"].map((k) => num(req.body[k]));
  if (vals.every((v) => v === null)) return res.status(400).json({ message: "Enter at least one measurement" });
  const LIMITS = { weight: [20, 400], waist: [20, 300], chest: [20, 300], hips: [20, 300] };
  const keys = Object.keys(LIMITS);
  for (let i = 0; i < keys.length; i++) {
    const [lo, hi] = LIMITS[keys[i]];
    if (vals[i] !== null && !(vals[i] >= lo && vals[i] <= hi)) {
      return res.status(400).json({ message: `${keys[i][0].toUpperCase()}${keys[i].slice(1)} must be between ${lo} and ${hi}` });
    }
  }
  try {
    await db.query(
      `INSERT INTO body_metrics (user_id, weight, waist, chest, hips) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id, logged_on) DO UPDATE SET
         weight=COALESCE($2, body_metrics.weight), waist=COALESCE($3, body_metrics.waist),
         chest=COALESCE($4, body_metrics.chest), hips=COALESCE($5, body_metrics.hips)`,
      [req.params.user_id, ...vals]
    );
    res.status(201).json({ success: true });
  } catch (err) {
    fail(res, err, "Could not save measurements");
  }
};

const deleteMetric = async (req, res) => {
  try {
    await db.query("DELETE FROM body_metrics WHERE id=$1 AND user_id=$2", [req.params.item_id, req.params.user_id]);
    res.json({ success: true });
  } catch (err) {
    fail(res, err, "Could not delete that entry");
  }
};

// ─── Progress photos ────────────────────────────────────────────────────────────

const MAX_PHOTO = 1_500_000; // characters of base64, roughly 1.1 MB

const getPhotos = async (req, res) => {
  try {
    const r = await db.query(
      `SELECT id, to_char(taken_on,'YYYY-MM-DD') AS taken_on, note, image
       FROM progress_photos WHERE user_id=$1 ORDER BY taken_on DESC, id DESC LIMIT 60`,
      [req.params.user_id]
    );
    res.json(r.rows);
  } catch (err) {
    fail(res, err, "Could not load photos");
  }
};

const addPhoto = async (req, res) => {
  const { image, note } = req.body;
  if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
    return res.status(400).json({ message: "Upload a JPG, PNG or WebP image" });
  }
  if (image.length > MAX_PHOTO) return res.status(413).json({ message: "That photo is too large" });
  try {
    const r = await db.query(
      `INSERT INTO progress_photos (user_id, note, image) VALUES ($1,$2,$3)
       RETURNING id, to_char(taken_on,'YYYY-MM-DD') AS taken_on, note, image`,
      [req.params.user_id, String(note || "").slice(0, 140) || null, image]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    fail(res, err, "Could not save that photo");
  }
};

const deletePhoto = async (req, res) => {
  try {
    await db.query("DELETE FROM progress_photos WHERE id=$1 AND user_id=$2", [req.params.item_id, req.params.user_id]);
    res.json({ success: true });
  } catch (err) {
    fail(res, err, "Could not delete that photo");
  }
};

export default {
  getStreak,
  getOverview,
  getPrefs,
  savePrefs,
  getSets,
  addSet,
  deleteSet,
  getRecords,
  getMetrics,
  saveMetrics,
  deleteMetric,
  getPhotos,
  addPhoto,
  deletePhoto,
};
