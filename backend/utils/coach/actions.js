import { db } from "../../database/database.js";
import { todayIST } from "../time.js";
import { evaluate, isRest } from "../workout/review.js";
import { estMinutes, slotFor } from "./context.js";

/* The changes the coach may propose. Each one is checked and turned into exact rows here, in code,
   so the AI picks WHAT to change but never writes to the database itself. Nothing is saved until
   the person confirms the card (apply), and every applied change can be undone. */

export const MEALS = { breakfast: "Breakfast", snack1: "Mid-morning snack", lunch: "Lunch", snack2: "Evening snack", dinner: "Dinner" };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PROPOSAL_TTL_MS = 24 * 60 * 60 * 1000;

const clean = (s, max) =>
  String(s ?? "")
    .replace(/[()"{}|\n\r]/g, " ")
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const fmt = (e) => `${e.name} (${e.sets}x${e.reps} — ${e.note || "Your own exercise"} — ~${e.kcal ?? e.sets * 8} kcal — ${e.muscles || "Full body"}${e.userNote ? ` — ${e.userNote}` : ""})`;
const fmtDay = (list) => (list.length ? list.map(fmt).join(" ") : "No exercises scheduled");
const short = (e) => `${e.name} ${e.sets}x${e.reps}`;
const mins = (n) => `${n} min`;

const normEx = (x, fallback = {}) => {
  const name = clean(x?.name ?? fallback.name, 60);
  const sets = Math.round(Number(x?.sets ?? fallback.sets));
  const reps = Math.round(Number(x?.reps ?? fallback.reps));
  if (!name || !(sets >= 1 && sets <= 10) || !(reps >= 1 && reps <= 100)) return null;
  return {
    name,
    sets,
    reps,
    note: clean(x?.note, 90) || fallback.note || "",
    muscles: clean(x?.muscle ?? x?.muscles, 30) || fallback.muscles || "Full body",
    userNote: clean(x?.userNote, 120) || fallback.userNote || "",
  };
};

const dayOf = (plan, n) => plan.find((d) => d.day === Number(n));
const planScore = (plan, profile) => {
  try {
    return evaluate(plan.map((d) => ({ day: d.day, focus: d.focus, exercises: d.exercises })), profile || {}).score;
  } catch {
    return null;
  }
};
const withDay = (plan, day, focus, exercises) => plan.map((d) => (d.day === day ? { ...d, focus, exercises } : d));
const scoreLine = (plan, next, profile) => {
  const a = planScore(plan, profile);
  const b = planScore(next, profile);
  return a == null || b == null ? null : a === b ? `Plan review score stays at ${a}/100.` : `Plan review score ${a} → ${b}/100.`;
};

/* ── Builders: (ctx, params) => { title, summary, changes, rows, ... } or { error } ───────────────── */

/* Keeps the main muscle groups: one exercise per group first, then trims sets to the time. */
function shorten(ctx, p) {
  const slot = dayOf(ctx.plan, p.day) || slotFor(ctx.plan, ctx.today);
  if (!slot) return { error: "You have no plan yet." };
  if (isRest(slot.focus, slot.exercises)) return { error: `Day ${slot.day} is a rest day, so there is nothing to shorten.` };
  const target = Math.min(90, Math.max(10, Math.round(Number(p.minutes)) || 0));
  if (!target) return { error: "How many minutes do you have?" };
  const before = estMinutes(slot.exercises);
  if (before <= target) return { error: `Day ${slot.day} is already about ${before} minutes.` };

  const budget = Math.max(2, Math.floor((target - 5) / 2.5)); // sets that fit
  const maxEx = Math.max(1, Math.floor(budget / 2));
  const firstOf = new Map();
  slot.exercises.forEach((e, i) => !firstOf.has(e.muscles) && firstOf.set(e.muscles, i));
  let picked = [...firstOf.values()].slice(0, maxEx);
  for (let i = 0; i < slot.exercises.length && picked.length < maxEx; i++) if (!picked.includes(i)) picked.push(i);
  picked.sort((a, b) => a - b);

  const keep = picked.map((i) => ({ ...slot.exercises[i], sets: Math.min(2, slot.exercises[i].sets) }));
  let left = budget - keep.reduce((n, e) => n + e.sets, 0);
  for (let round = 0; left > 0 && round < 10; round++) {
    let grew = false;
    keep.forEach((e, k) => {
      if (left > 0 && e.sets < slot.exercises[picked[k]].sets) {
        e.sets++;
        left--;
        grew = true;
      }
    });
    if (!grew) break;
  }
  const after = estMinutes(keep);
  const next = withDay(ctx.plan, slot.day, slot.focus, keep);
  return {
    day: slot.day,
    title: `Shorten day ${slot.day} to about ${mins(after)}`,
    summary: `${slot.focus}: ${slot.exercises.length} exercises (${mins(before)}) → ${keep.length} exercises (${mins(after)}), keeping a movement for each main muscle group where the time allows.`,
    changes: [
      { label: `Day ${slot.day} · ${slot.focus}`, before: slot.exercises.map(short), after: keep.map(short) },
    ],
    note: scoreLine(ctx.plan, next, ctx.profile),
    rows: [{ day: slot.day, focus: slot.focus, exercises: keep }],
  };
}

function replaceExercise(ctx, p) {
  const slot = dayOf(ctx.plan, p.day) || slotFor(ctx.plan, ctx.today);
  if (!slot) return { error: "You have no plan yet." };
  const at = slot.exercises.findIndex((e) => e.name.toLowerCase() === String(p.exercise || "").trim().toLowerCase());
  if (at === -1) return { error: `I could not find "${clean(p.exercise, 40)}" on day ${slot.day}.` };
  const old = slot.exercises[at];
  const sub = normEx(p.with, { sets: old.sets, reps: old.reps, muscles: old.muscles });
  if (!sub) return { error: "The replacement exercise was not valid." };
  if (sub.name.toLowerCase() === old.name.toLowerCase()) return { error: "That is the same exercise." };
  const list = slot.exercises.map((e, i) => (i === at ? sub : e));
  const next = withDay(ctx.plan, slot.day, slot.focus, list);
  return {
    day: slot.day,
    title: `Swap ${old.name} for ${sub.name}`,
    summary: `Day ${slot.day} (${slot.focus}): ${old.name} ${old.sets}x${old.reps} becomes ${sub.name} ${sub.sets}x${sub.reps}.`,
    changes: [{ label: `Day ${slot.day} · ${slot.focus}`, before: [short(old)], after: [short(sub)] }],
    note: scoreLine(ctx.plan, next, ctx.profile),
    rows: [{ day: slot.day, focus: slot.focus, exercises: list }],
  };
}

/* Moves a missed session by swapping two days' contents, so nothing is lost and the week stays balanced. */
function reschedule(ctx, p) {
  const a = dayOf(ctx.plan, p.from_day);
  const b = dayOf(ctx.plan, p.to_day);
  if (!a || !b || a.day === b.day) return { error: "Tell me which two days to swap." };
  const next = ctx.plan.map((d) => (d.day === a.day ? { ...d, focus: b.focus, exercises: b.exercises } : d.day === b.day ? { ...d, focus: a.focus, exercises: a.exercises } : d));
  const label = (d) => (isRest(d.focus, d.exercises) ? "Rest" : d.focus);
  return {
    title: `Swap day ${a.day} and day ${b.day}`,
    summary: `Day ${a.day} (${label(a)}) moves to day ${b.day}, and day ${b.day} (${label(b)}) moves to day ${a.day}.`,
    changes: [
      { label: `Day ${a.day}`, before: [label(a)], after: [label(b)] },
      { label: `Day ${b.day}`, before: [label(b)], after: [label(a)] },
    ],
    note: scoreLine(ctx.plan, next, ctx.profile),
    rows: [
      { day: a.day, focus: b.focus, exercises: b.exercises, raw: b.raw },
      { day: b.day, focus: a.focus, exercises: a.exercises, raw: a.raw },
    ],
  };
}

function travel(ctx, p) {
  const slot = dayOf(ctx.plan, p.day) || slotFor(ctx.plan, ctx.today);
  if (!slot) return { error: "You have no plan yet." };
  const list = (Array.isArray(p.exercises) ? p.exercises : []).slice(0, 10).map((x) => normEx(x)).filter(Boolean);
  if (list.length < 3) return { error: "I could not build a travel workout this time." };
  const next = withDay(ctx.plan, slot.day, "Travel", list);
  return {
    day: slot.day,
    title: `Travel workout for day ${slot.day}`,
    summary: `Replaces day ${slot.day} (${slot.focus}) with ${list.length} exercises, about ${mins(estMinutes(list))}, that need little or no equipment. Undo brings the original back.`,
    changes: [{ label: `Day ${slot.day}`, before: slot.exercises.map(short), after: list.map(short) }],
    note: scoreLine(ctx.plan, next, ctx.profile),
    rows: [{ day: slot.day, focus: "Travel", exercises: list }],
  };
}

/* Words that mean the same thing for an allergy, so "dairy" also catches paneer and ghee. */
const RELATED = {
  dairy: ["milk", "paneer", "cheese", "curd", "yogurt", "yoghurt", "butter", "ghee", "cream", "whey", "lassi"],
  lactose: ["milk", "paneer", "cheese", "curd", "yogurt", "yoghurt", "butter", "cream", "whey", "lassi"],
  gluten: ["wheat", "roti", "chapati", "bread", "pasta", "atta", "maida", "barley", "rye", "semolina", "suji", "noodle"],
  wheat: ["roti", "chapati", "bread", "pasta", "atta", "maida", "semolina", "suji", "noodle"],
  nut: ["almond", "cashew", "walnut", "pistachio", "peanut", "hazelnut", "pecan"],
  peanut: ["groundnut"],
  fish: ["salmon", "tuna", "sardine", "mackerel", "cod"],
  seafood: ["fish", "prawn", "shrimp", "crab", "lobster", "salmon", "tuna", "squid"],
  shellfish: ["prawn", "shrimp", "crab", "lobster", "oyster", "mussel", "clam"],
  soy: ["soya", "tofu", "tempeh", "edamame"],
  egg: ["omelette", "omelet", "mayonnaise"],
};

export const allergenIn = (text, allergy) => {
  const t = String(text).toLowerCase();
  const words = String(allergy || "")
    .split(/[,;/]|\band\b/i)
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length > 2 && !/^(none|no|nil|n\/a)$/.test(w));
  for (const w of words) {
    const stem = w.replace(/(es|s)$/, "");
    const list = [w, stem, ...(RELATED[stem] || RELATED[w] || [])];
    const found = list.find((x) => x.length > 2 && t.includes(x));
    if (found) return w;
  }
  return null;
};

const kcalOf = (t) => Number(String(t ?? "").match(/(\d+)\s*k?cal/i)?.[1]) || null;

function substituteMeal(ctx, p) {
  const key = String(p.meal || "").toLowerCase();
  if (!MEALS[key]) return { error: "Which meal should I change?" };
  const dayName = DAYS.find((d) => d.toLowerCase() === String(p.day || "").trim().toLowerCase());
  const row = ctx.diet.find((d) => d.dayname === dayName);
  if (!row) return { error: "I could not find that day in your meal plan." };
  // Keeps "Name (portion — benefit — ~N kcal)" intact, unlike clean(), which strips the brackets
  const text = String(p.with ?? "").replace(/[\n\r"{}|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  if (text.length < 4) return { error: "The replacement meal was empty." };

  // Allergies are a hard rule: reject here even if the AI ignored them.
  const hit = allergenIn(text, ctx.profile?.allergy);
  if (hit) return { error: `That meal contains ${hit}, which is on your allergy list, so I will not suggest it.` };

  const oldK = kcalOf(row[key]);
  const newK = kcalOf(text);
  const delta = oldK != null && newK != null ? newK - oldK : null;
  const total = kcalOf(row.totalcalories);
  const newTotal = delta != null && total != null ? `~${total + delta} cal` : row.totalcalories;
  return {
    title: `New ${MEALS[key].toLowerCase()} for ${dayName}`,
    summary: `${dayName} ${MEALS[key].toLowerCase()}: ${String(row[key]).split(" (")[0]} → ${text.split(" (")[0]}${delta != null ? ` (${delta >= 0 ? "+" : ""}${delta} cal, day total ${newTotal})` : ""}.`,
    changes: [{ label: `${dayName} · ${MEALS[key]}`, before: [row[key]], after: [text] }],
    meal: { id: row.id, dayname: dayName, key, text, total: newTotal },
  };
}

export const BUILDERS = { shorten_workout: shorten, replace_exercise: replaceExercise, reschedule_day: reschedule, travel_workout: travel, substitute_meal: substituteMeal };

/* Turns the AI's chosen action into a stored, confirmable proposal. */
export async function createProposal(userId, ctx, action) {
  const build = BUILDERS[action?.type];
  if (!build) return { error: "unknown action" };
  const built = build(ctx, action);
  if (built.error) return { error: built.error };

  const isMeal = action.type === "substitute_meal";
  const touched = isMeal ? [] : built.rows.map((r) => r.day);
  const before = isMeal
    ? { meal: { id: built.meal.id, key: built.meal.key, text: ctx.diet.find((d) => d.id === built.meal.id)[built.meal.key], total: ctx.diet.find((d) => d.id === built.meal.id).totalcalories } }
    : { days: ctx.plan.filter((d) => touched.includes(d.day)).map((d) => ({ day: d.day, focus: d.focus, text: d.raw })) };
  const payload = isMeal ? { meal: built.meal } : { rows: built.rows.map((r) => ({ day: r.day, focus: r.focus, text: r.raw ?? fmtDay(r.exercises), names: r.exercises.map((e) => e.name) })) };
  const preview = { title: built.title, summary: built.summary, changes: built.changes, note: built.note || null };

  const r = await db.query(
    "INSERT INTO coach_actions (user_id, type, payload, preview, before) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [userId, action.type, JSON.stringify(payload), JSON.stringify(preview), JSON.stringify(before)]
  );
  return { id: r.rows[0].id, type: action.type, status: "proposed", ...preview };
}

/* ── Applying and undoing ────────────────────────────────────────────────────────────────────────── */

const readDays = async (userId, days) => {
  const r = await db.query("SELECT day, focus, exercises FROM workouts WHERE user_id=$1 AND day = ANY($2) ORDER BY day", [userId, days]);
  return r.rows.map((x) => ({ day: Number(x.day), focus: x.focus, text: x.exercises }));
};
const sameDays = (a, b) => a.length === b.length && a.every((x, i) => x.day === b[i].day && x.focus === b[i].focus && x.text === b[i].text);

/* Today's ticks follow their exercise by name, as on the workout page. */
async function writeDay(userId, day, focus, text, names) {
  await db.query("UPDATE workouts SET focus=$1, exercises=$2 WHERE user_id=$3 AND day=$4", [focus, text, userId, day]);
  const today = todayIST();
  const ticks = await db.query("SELECT exercisename, isdone FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date", [userId, day, today]);
  await db.query("DELETE FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date", [userId, day, today]);
  for (const t of ticks.rows) {
    const at = names.indexOf(t.exercisename);
    if (at === -1) continue;
    await db.query("INSERT INTO workoutdone (user_id, day, exercise, isdone, exercisename, done_on) VALUES ($1,$2,$3,$4,$5,$6::date)", [userId, day, at, t.isdone, t.exercisename, today]);
  }
}

const namesOf = (text) => [...String(text).matchAll(/([^()]+?)\s*\(/g)].map((m) => m[1].replace(/^[\s,]+/, "").trim()).filter(Boolean);

export async function loadAction(userId, id) {
  const r = await db.query("SELECT * FROM coach_actions WHERE id=$1 AND user_id=$2", [id, userId]);
  return r.rows[0] || null;
}

export async function applyAction(userId, id) {
  const a = await loadAction(userId, id);
  if (!a) return { code: 404, message: "That suggestion no longer exists." };
  if (a.status !== "proposed") return { code: 409, message: a.status === "applied" ? "Already applied." : "This suggestion is no longer open." };
  if (Date.now() - new Date(a.created_at).getTime() > PROPOSAL_TTL_MS) return { code: 410, message: "This suggestion is more than a day old. Ask the coach again." };

  if (a.type === "substitute_meal") {
    const m = a.payload.meal;
    const cur = await db.query("SELECT * FROM diet WHERE id=$1 AND user_id=$2", [m.id, userId]);
    if (!cur.rows[0] || cur.rows[0][m.key] !== a.before.meal.text) return { code: 409, message: "Your meal plan changed since this was suggested. Ask the coach again." };
    await db.query(`UPDATE diet SET ${m.key}=$1, totalcalories=$2 WHERE id=$3 AND user_id=$4`, [m.text, m.total, m.id, userId]);
    await db.query("UPDATE coach_actions SET status='applied', applied_at=NOW(), after=$1 WHERE id=$2", [JSON.stringify({ ok: true }), id]);
    return { code: 200, kind: "diet" };
  }

  const days = a.payload.rows.map((r) => r.day);
  const current = await readDays(userId, days);
  if (!sameDays(current, a.before.days)) return { code: 409, message: "Your plan changed since this was suggested. Ask the coach again." };
  for (const r of a.payload.rows) await writeDay(userId, r.day, r.focus, r.text, r.names);
  await db.query("DELETE FROM plan_reviews WHERE user_id=$1", [userId]); // the old review no longer matches
  await db.query("UPDATE coach_actions SET status='applied', applied_at=NOW(), after=$1 WHERE id=$2", [JSON.stringify({ days: await readDays(userId, days) }), id]);
  return { code: 200, kind: "workout" };
}

export async function undoAction(userId, id) {
  const a = await loadAction(userId, id);
  if (!a) return { code: 404, message: "That change no longer exists." };
  if (a.status !== "applied") return { code: 409, message: "Only an applied change can be undone." };

  if (a.type === "substitute_meal") {
    const m = a.payload.meal;
    const cur = await db.query("SELECT * FROM diet WHERE id=$1 AND user_id=$2", [m.id, userId]);
    if (!cur.rows[0] || cur.rows[0][m.key] !== m.text) return { code: 409, message: "That meal was changed again, so I left it alone." };
    await db.query(`UPDATE diet SET ${m.key}=$1, totalcalories=$2 WHERE id=$3 AND user_id=$4`, [a.before.meal.text, a.before.meal.total, m.id, userId]);
    await db.query("UPDATE coach_actions SET status='undone' WHERE id=$1", [id]);
    return { code: 200, kind: "diet" };
  }

  const days = a.before.days.map((d) => d.day);
  if (!sameDays(await readDays(userId, days), a.after.days)) return { code: 409, message: "Those days were changed again, so I left them alone." };
  for (const d of a.before.days) await writeDay(userId, d.day, d.focus, d.text, namesOf(d.text));
  await db.query("DELETE FROM plan_reviews WHERE user_id=$1", [userId]);
  await db.query("UPDATE coach_actions SET status='undone' WHERE id=$1", [id]);
  return { code: 200, kind: "workout" };
}

export async function dismissAction(userId, id) {
  await db.query("UPDATE coach_actions SET status='dismissed' WHERE id=$1 AND user_id=$2 AND status='proposed'", [id, userId]);
}
