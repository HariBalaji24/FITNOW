import { db } from "../database/database.js";
import { todayIST } from "../utils/time.js";
import { parseExercises, isRest } from "../utils/workout/review.js";
import { slotFor, estMinutes, dayNum, WEEKDAYS } from "../utils/coach/context.js";
import { computeStats } from "./habitscontroller.js";
import { adjust, toText, coachMessage, KINDS } from "../utils/workout/today.js";

/* The Today page: one request gives everything needed to decide "what do I do now". */

const MEAL_AT = [
  [10, "breakfast", "Breakfast"],
  [12, "snack1", "Mid-morning snack"],
  [15, "lunch", "Lunch"],
  [18, "snack2", "Evening snack"],
  [24, "dinner", "Dinner"],
];
const hourIST = () => Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })) % 24;
const kcalOf = (t) => Number(String(t ?? "").match(/(\d+)\s*k?cal/i)?.[1]) || null;

const loadPlan = async (userId) => {
  const r = await db.query("SELECT day, focus, exercises FROM workouts WHERE user_id=$1 AND day <= 7 ORDER BY day", [userId]);
  return r.rows.map((x) => ({ day: Number(x.day), focus: x.focus, exercises: parseExercises(x.exercises) }));
};

const loadAdjust = async (userId, today) => {
  const r = await db.query("SELECT * FROM today_adjust WHERE user_id=$1 AND on_date=$2::date", [userId, today]);
  return r.rows[0] || null;
};

const started = async (userId, day, today) =>
  (await db.query("SELECT 1 FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date AND isdone=true LIMIT 1", [userId, day, today])).rowCount > 0;

const build = async (userId) => {
  const today = todayIST();
  const plan = await loadPlan(userId);
  if (!plan.length) return { hasPlan: false };

  const slot = slotFor(plan, today);
  const adj = await loadAdjust(userId, today);
  const planRest = isRest(slot.focus, slot.exercises);
  const exercises = adj ? parseExercises(adj.exercises) : slot.exercises;
  const rest = adj ? false : planRest;

  const dow = (new Date(dayNum(today) * 86400000).getUTCDay() + 6) % 7;
  const weekday = WEEKDAYS[dow];

  const [ticks, dates, week, diet] = await Promise.all([
    db.query("SELECT COUNT(*)::int AS n FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date AND isdone=true", [userId, slot.day, today]),
    db.query("SELECT DISTINCT to_char(done_on,'YYYY-MM-DD') AS d FROM workoutdone WHERE user_id=$1 AND isdone=true ORDER BY d", [userId]),
    db.query(
      "SELECT COUNT(DISTINCT done_on)::int AS n FROM workoutdone WHERE user_id=$1 AND isdone=true AND done_on >= $2::date",
      [userId, new Date((dayNum(today) - dow) * 86400000).toISOString().slice(0, 10)]
    ),
    db.query("SELECT * FROM diet WHERE user_id=$1 AND dayname=$2 LIMIT 1", [userId, weekday]),
  ]);

  const doneToday = ticks.rows[0].n;
  const stats = computeStats(dates.rows.map((r) => r.d), today);
  const weekCount = week.rows[0].n;
  const trainingDays = plan.filter((d) => !isRest(d.focus, d.exercises)).length;

  let meal = null;
  const row = diet.rows[0];
  if (row) {
    const h = hourIST();
    const [, key, label] = MEAL_AT.find(([lim]) => h < lim);
    meal = { label, text: row[key], kcal: kcalOf(row[key]), dayKcal: kcalOf(row.totalcalories) };
  }

  const message = coachMessage({
    restDay: rest,
    adjustment: adj,
    doneToday,
    total: exercises.length,
    streak: stats,
    weekCount,
    goal: trainingDays || 4,
    plannedLeft: Math.max(0, trainingDays - weekCount),
  });

  return {
    hasPlan: true,
    date: today,
    weekday,
    day: slot.day,
    focus: adj ? adj.focus : slot.focus,
    rest,
    plannedFocus: slot.focus,
    text: adj ? adj.exercises : null,
    exercises: exercises.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, muscles: e.muscles })),
    minutes: rest ? 0 : adj?.minutes || estMinutes(exercises),
    doneToday,
    adjustment: adj ? { kind: adj.kind, label: adj.label, summary: adj.summary, changes: adj.changes, planned: slot.focus } : null,
    week: { done: weekCount, planned: trainingDays },
    meal,
    message,
  };
};

export const getToday = async (req, res) => {
  try {
    res.json(await build(req.userId));
  } catch (err) {
    console.error("today", err);
    res.status(500).json({ message: "Could not load today" });
  }
};

export const setAdjust = async (req, res) => {
  const kind = String(req.body.kind || "");
  if (!KINDS.includes(kind)) return res.status(400).json({ message: "Unknown adjustment" });
  try {
    const today = todayIST();
    const plan = await loadPlan(req.userId);
    const slot = plan.length ? slotFor(plan, today) : null;
    if (!slot) return res.status(404).json({ message: "You have no plan yet." });

    const out = adjust(slot, kind, { equipment: req.body.equipment });
    if (out.error) return res.status(422).json({ message: out.error });

    // Ticks are saved by position in the list, so the list must not change once someone has started.
    if (await started(req.userId, slot.day, today)) return res.status(409).json({ message: "You have already started today's workout, so it cannot be changed now." });
    await db.query(
      `INSERT INTO today_adjust (user_id, on_date, kind, label, focus, exercises, minutes, summary, changes)
       VALUES ($1,$2::date,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (user_id, on_date) DO UPDATE SET kind=$3, label=$4, focus=$5, exercises=$6, minutes=$7, summary=$8, changes=$9, created_at=NOW()`,
      [req.userId, today, kind, out.label, out.focus, toText(out.list), out.minutes, out.summary, JSON.stringify(out.changes)]
    );
    res.json(await build(req.userId));
  } catch (err) {
    console.error("today adjust", err);
    res.status(500).json({ message: "Could not change today" });
  }
};

export const clearAdjust = async (req, res) => {
  try {
    const plan = await loadPlan(req.userId);
    const slot = plan.length ? slotFor(plan, todayIST()) : null;
    if (slot && (await started(req.userId, slot.day, todayIST()))) return res.status(409).json({ message: "You have already started today's workout, so it cannot be changed now." });
    await db.query("DELETE FROM today_adjust WHERE user_id=$1 AND on_date=$2::date", [req.userId, todayIST()]);
    res.json(await build(req.userId));
  } catch (err) {
    console.error("today reset", err);
    res.status(500).json({ message: "Could not reset today" });
  }
};
