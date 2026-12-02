import { db } from "../database/database.js";
import { todayIST } from "./time.js";
import { parseExercises, isRest } from "./reviewengine.js";

/* Everything the coach is allowed to know about a person, gathered in one place and written as plain text.
   The AI only ever sees this text, so the coach cannot "remember" anything that is not here. */

export const DAY_MS = 86400000;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const dayNum = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
export const iso = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const LOWER = /squat|deadlift|lunge|leg|glute|calf|hip|step/i;

/* Day 1 of the plan is Monday, day 2 Tuesday and so on, so today's workout follows the weekday.
   A plan with fewer than 7 days wraps around. */
export const slotFor = (days, isoDate) => {
  if (!days.length) return null;
  const dow = (new Date(dayNum(isoDate) * DAY_MS).getUTCDay() + 6) % 7; // Monday = 0
  return days[dow % days.length];
};

export const estMinutes = (list) => Math.round(list.reduce((n, e) => n + e.sets, 0) * 2.5 + 5);

export const line = (e) => `${e.name} ${e.sets}x${e.reps}${e.muscles ? ` (${e.muscles})` : ""}`;

/* Heavier next time? Only when the last session hit the planned reps on every set, at one weight. */
export const overloadHints = (sessions, plan) => {
  const target = new Map();
  for (const d of plan) for (const e of d.exercises) target.set(e.name.toLowerCase(), e);
  const hints = [];
  for (const [name, list] of Object.entries(sessions)) {
    const sorted = [...list].sort((a, b) => (a.on < b.on ? 1 : -1)); // newest first
    const last = sorted[0];
    const plan1 = target.get(name.toLowerCase());
    const top = Math.max(...last.sets.map((s) => s.weight));
    const hit = plan1 ? last.sets.length >= plan1.sets && last.sets.every((s) => s.reps >= plan1.reps) : false;
    const text = `${name}: last ${last.on}, ${last.sets.map((s) => `${s.weight}kg x${s.reps}`).join(", ")}`;
    if (top <= 0) hints.push(`${text} (bodyweight: add a rep or a set, or slow the tempo)`);
    else if (!plan1) hints.push(`${text} (not in the current plan)`);
    else if (hit) hints.push(`${text} -> READY to go up: try ${top + (LOWER.test(name) ? 5 : 2.5)}kg for ${plan1.sets}x${plan1.reps}`);
    else hints.push(`${text} -> not ready yet: stay at ${top}kg until all ${plan1.sets} sets reach ${plan1.reps} reps`);
  }
  return hints;
};

export const ALL_SLICES = ["history", "sets", "metrics", "review"];
const none = { rows: [] };

/* The plan, diet, profile and today's ticks are always loaded (the change builders need them).
   The rest, `slices`, are loaded only when the question or the memory rebuild needs them. */
export async function loadCoachData(userId, slices = ALL_SLICES) {
  const want = (s) => slices.includes(s);
  const today = todayIST();
  const t = dayNum(today);
  const weekStart = t - ((new Date(t * DAY_MS).getUTCDay() + 6) % 7);

  const [prof, wk, diet, ticks, done, sets, metrics, rev, prefs] = await Promise.all([
    db.query("SELECT * FROM personalinfo WHERE user_id=$1", [userId]),
    db.query("SELECT day, focus, exercises FROM workouts WHERE user_id=$1 AND day <= 7 ORDER BY day", [userId]),
    db.query(
      `SELECT * FROM diet WHERE user_id=$1
       ORDER BY array_position(ARRAY['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], dayname), id`,
      [userId]
    ),
    db.query("SELECT day, exercisename FROM workoutdone WHERE user_id=$1 AND isdone=true AND done_on=$2::date", [userId, today]),
    !want("history")
      ? none
      : db.query(
          `SELECT to_char(done_on,'YYYY-MM-DD') AS d, day, COUNT(*)::int AS n FROM workoutdone
           WHERE user_id=$1 AND isdone=true AND done_on >= $2::date GROUP BY done_on, day ORDER BY done_on`,
          [userId, iso(t - 20)]
        ),
    !want("sets")
      ? none
      : db.query(
          `SELECT exercise, reps, weight, to_char(logged_on,'YYYY-MM-DD') AS on FROM set_logs
           WHERE user_id=$1 AND logged_on >= $2::date ORDER BY logged_on, set_no`,
          [userId, iso(t - 45)]
        ),
    !want("metrics")
      ? none
      : db.query(
          `SELECT to_char(logged_on,'YYYY-MM-DD') AS on, weight, waist FROM body_metrics
           WHERE user_id=$1 ORDER BY logged_on DESC LIMIT 6`,
          [userId]
        ),
    !want("review") ? none : db.query("SELECT review FROM plan_reviews WHERE user_id=$1", [userId]),
    db.query("SELECT weekly_goal FROM user_prefs WHERE user_id=$1", [userId]),
  ]);

  const profile = prof.rows[0] || null;
  const plan = wk.rows.map((r) => ({ day: Number(r.day), focus: r.focus, exercises: parseExercises(r.exercises), raw: r.exercises }));
  return { today, t, weekStart, profile, plan, diet: diet.rows, todayTicks: ticks.rows, doneDates: new Set(done.rows.map((r) => r.d)), sets: sets.rows, metrics: metrics.rows, review: rev.rows[0]?.review || null, goal: prefs.rows[0]?.weekly_goal };
}

export function describeContext(c) {
  const out = [];
  const p = c.profile;

  out.push("## PROFILE AND RESTRICTIONS");
  if (!p) out.push("Profile not filled in.");
  else {
    out.push(
      [
        p.age && `${p.age} years`,
        p.gender,
        p.height && `${p.height} cm`,
        p.weight && `${p.weight} kg`,
        p.targetweight && `target ${p.targetweight} kg`,
        p.goal && `goal: ${p.goal}`,
        p.experience && `experience: ${p.experience}`,
        p.equipment && `equipment available: ${p.equipment}`,
        p.frequency && `wants ${p.frequency} training days a week`,
        p.duration && `usual session ${p.duration} minutes`,
      ]
        .filter(Boolean)
        .join("; ")
    );
    out.push(
      `Injuries or sore areas to protect: ${p.injury || "none"}. Health condition: ${p.condition || "none"}. Diet: ${p.diet || "not given"}, cuisine ${p.meal || "not given"}. Allergies and foods to avoid: ${p.allergy || "none"}.`
    );
  }

  const slot = slotFor(c.plan, c.today);
  out.push(`\n## TODAY (${WEEKDAYS[(new Date(c.t * DAY_MS).getUTCDay() + 6) % 7]} ${c.today})`);
  if (!slot) out.push("No workout plan yet.");
  else {
    const rest = isRest(slot.focus, slot.exercises);
    const doneNames = new Set(c.todayTicks.filter((d) => Number(d.day) === slot.day).map((d) => d.exercisename));
    out.push(
      rest
        ? `Today is plan day ${slot.day}: ${slot.focus} (rest day).`
        : `Today is plan day ${slot.day}: ${slot.focus}, about ${estMinutes(slot.exercises)} minutes, ${slot.exercises.length} exercises. Ticked off so far: ${doneNames.size ? [...doneNames].join(", ") : "nothing"}.`
    );
  }

  out.push("\n## CURRENT WORKOUT PLAN (day 1 = Monday)");
  if (!c.plan.length) out.push("none");
  for (const d of c.plan) {
    out.push(isRest(d.focus, d.exercises) ? `Day ${d.day}: ${d.focus || "Rest"} (rest)` : `Day ${d.day}: ${d.focus}, ~${estMinutes(d.exercises)} min: ${d.exercises.map(line).join("; ")}`);
  }

  // Missed: a training day whose weekday has already passed this week with nothing ticked on that date
  const dow = c.t - c.weekStart;
  const missed = [];
  if (c.plan.length) {
    for (let i = 0; i < dow; i++) {
      const d = c.plan[i % c.plan.length];
      if (!isRest(d.focus, d.exercises) && !c.doneDates.has(iso(c.weekStart + i))) {
        missed.push(`${WEEKDAYS[i]} (plan day ${d.day}, ${d.focus})`);
      }
    }
  }

  const weekDone = [...c.doneDates].filter((d) => dayNum(d) >= c.weekStart).length;
  const goal = c.goal ?? (Number(p?.frequency) >= 1 ? Number(p.frequency) : 4);
  out.push("\n## HISTORY AND GOALS");
  out.push(`Trained on ${[...c.doneDates].length} of the last 21 days. Dates: ${[...c.doneDates].join(", ") || "none"}.`);
  out.push(`Weekly goal: ${goal} sessions. This week so far: ${weekDone}. Missed this week: ${missed.length ? missed.join("; ") : "none"}.`);

  // Logged sets
  const bySession = {};
  for (const r of c.sets) {
    const list = (bySession[r.exercise] ||= []);
    let s = list.find((x) => x.on === r.on);
    if (!s) list.push((s = { on: r.on, sets: [] }));
    s.sets.push({ reps: r.reps, weight: r.weight });
  }
  out.push("\n## LOGGED SETS (last 45 days) AND PROGRESSIVE OVERLOAD STATUS");
  const hints = overloadHints(bySession, c.plan);
  out.push(hints.length ? hints.join("\n") : "No sets logged yet.");

  out.push("\n## PROGRESS TRENDS");
  if (c.metrics.length >= 2) {
    const [latest, ...rest] = c.metrics;
    const oldest = rest[rest.length - 1];
    const w = latest.weight != null && oldest.weight != null ? `weight ${oldest.weight} -> ${latest.weight} kg (${(latest.weight - oldest.weight).toFixed(1)}) between ${oldest.on} and ${latest.on}` : "";
    out.push(w || "Not enough weight entries.");
  } else out.push("Fewer than two body measurements logged.");
  const vol = (from, to) => c.sets.filter((r) => dayNum(r.on) >= from && dayNum(r.on) < to).reduce((n, r) => n + r.weight * r.reps, 0);
  out.push(`Weight lifted this week ${Math.round(vol(c.weekStart, c.weekStart + 7))} kg, last week ${Math.round(vol(c.weekStart - 7, c.weekStart))} kg.`);

  out.push("\n## PLAN REVIEW (rule-based review of the plan)");
  if (!c.review) out.push("No review has been run yet.");
  else {
    out.push(`Score ${c.review.score}/100 (${c.review.grade}). ${c.review.verdict || ""}`);
    for (const i of c.review.issues || []) out.push(`- [${i.severity}] ${i.title}: ${i.detail}${i.fix ? ` Fix: ${i.fix}` : ""}`);
  }

  out.push("\n## DIET PLAN");
  if (!c.diet.length) out.push("none");
  for (const d of c.diet) {
    out.push(`${d.dayname} (${d.totalcalories}): breakfast ${d.breakfast}; snack1 ${d.snack1}; lunch ${d.lunch}; snack2 ${d.snack2}; dinner ${d.dinner}`);
  }
  return out.join("\n");
}

export async function buildCoachContext(userId) {
  const data = await loadCoachData(userId);
  return { data, text: describeContext(data) };
}
