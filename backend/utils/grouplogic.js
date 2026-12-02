import { toText } from "./todayplan.js";

/* The rules behind the group features, as plain functions with no database, so they can be tested alone. */

export const DAY_MS = 86400000;
export const dayNum = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
export const isoOf = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);
export const mondayOf = (iso) => {
  const n = dayNum(iso);
  return isoOf(n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7));
};
export const addDays = (iso, n) => isoOf(dayNum(iso) + n);

export const EMOJI = ["💪", "🔥", "👏"];
export const CHALLENGE_XP = 100;

/* ── Leaderboard ─────────────────────────────────────────────────────────────── */

export const METRICS = ["days", "streak", "improved"];

const score = (m, metric) => {
  if (metric === "streak") return m.streak ?? 0;
  if (metric === "improved") return (m.weekDays ?? 0) - (m.prevWeekDays ?? 0);
  return m.weekDays ?? 0;
};

/* Highest first. Ties fall back to training days, then exercises, then name, so the order never jumps around.
   People who keep progress private sit at the bottom: they cannot be ranked on what nobody can see. */
export function rankMembers(members, metric = "days") {
  const m = METRICS.includes(metric) ? metric : "days";
  return [...members].sort((a, b) => {
    if (!!a.sharing !== !!b.sharing) return a.sharing ? -1 : 1;
    return (
      score(b, m) - score(a, m) ||
      (b.weekDays ?? 0) - (a.weekDays ?? 0) ||
      (b.weekDone ?? 0) - (a.weekDone ?? 0) ||
      String(a.name).localeCompare(String(b.name))
    );
  });
}

/* ── Challenges ──────────────────────────────────────────────────────────────── */

/* rows: [{ user_id, days }] for people who share progress, counted inside the challenge's dates.
   total: everyone's training days add up to the target.  each: every sharing member reaches the target. */
export function evaluateChallenge(ch, rows, today) {
  const people = rows.map((r) => ({ user_id: r.user_id, days: Number(r.days) || 0 }));
  const sum = people.reduce((n, p) => n + p.days, 0);
  const target = Number(ch.target);
  let reached = false;
  let progress = 0;
  let winners = [];

  if (ch.mode === "each") {
    const meeting = people.filter((p) => p.days >= target);
    progress = meeting.length;
    reached = people.length > 0 && meeting.length === people.length;
    winners = meeting.map((p) => p.user_id);
  } else {
    progress = Math.min(sum, target);
    reached = sum >= target;
    winners = people.filter((p) => p.days >= 1).map((p) => p.user_id);
  }
  const outOf = ch.mode === "each" ? people.length : target;
  const over = String(ch.ends_on) < today;
  const left = Math.max(0, dayNum(String(ch.ends_on)) - dayNum(today) + 1);
  return { progress, outOf, reached, over, left, winners, people };
}

export function challengeTitle(mode, target, days) {
  const span = days === 7 ? "this week" : days === 14 ? "in 2 weeks" : `in ${days} days`;
  return mode === "each" ? `Everyone trains ${target} ${target === 1 ? "day" : "days"} ${span}` : `${target} training days together ${span}`;
}

export function checkChallengeInput({ mode, target, days }) {
  const m = mode === "each" ? "each" : mode === "total" ? "total" : null;
  const d = Math.round(Number(days));
  const t = Math.round(Number(target));
  if (!m) return { error: "Pick a challenge type." };
  if (![7, 14, 30].includes(d)) return { error: "A challenge lasts 7, 14 or 30 days." };
  const max = m === "each" ? d : 300;
  if (!(t >= 1 && t <= max)) return { error: m === "each" ? `Each person can train 1 to ${d} days in ${d} days.` : "The target must be 1 to 300 training days." };
  return { mode: m, target: t, days: d };
}

/* ── Feed ────────────────────────────────────────────────────────────────────── */

/* One line per person per day ("Ravi finished 5 exercises"), not one per tick.
   rows: [{ user_id, d, n, names[], at }]; reactions: [{ target_user, d, user_id, emoji }] */
export function buildFeed(rows, reactions, nameOf, meId) {
  const bag = new Map();
  for (const r of reactions) {
    const key = `${r.target_user}|${r.d}`;
    if (!bag.has(key)) bag.set(key, {});
    const e = (bag.get(key)[r.emoji] ||= { n: 0, mine: false });
    e.n++;
    if (r.user_id === meId) e.mine = true;
  }
  return rows.map((r) => ({
    type: "workout",
    userId: r.user_id,
    name: nameOf[r.user_id] || "Member",
    isMe: r.user_id === meId,
    date: r.d,
    count: Number(r.n),
    exercises: [...new Set((r.names || []).filter(Boolean))].slice(0, 3),
    at: r.at,
    reactions: bag.get(`${r.user_id}|${r.d}`) || {},
  }));
}

/* ── Recap ───────────────────────────────────────────────────────────────────── */

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* stats: { sharing, weekDays, prevWeekDays, leader:{name,days}|null, topStreak:{name,days}|null, quiet:[weekday], challenge }
   Used when the AI is busy, and as the facts the AI is given, so the recap is always true. */
export function fallbackRecap(stats) {
  if (!stats.sharing) return "Nobody in this group is sharing progress yet, so there is nothing to recap. Turn on sharing to appear here.";
  const parts = [];
  const diff = stats.weekDays - stats.prevWeekDays;
  parts.push(
    `This week the group has ${plural(stats.weekDays, "training day")}${
      stats.prevWeekDays ? `, ${diff === 0 ? "level with" : diff > 0 ? `${diff} up on` : `${-diff} down on`} last week` : ""
    }.`
  );
  if (stats.leader && stats.leader.days > 0) parts.push(`${stats.leader.name} leads with ${plural(stats.leader.days, "day")}.`);
  if (stats.topStreak && stats.topStreak.days >= 3) parts.push(`${stats.topStreak.name} is on a ${stats.topStreak.days}-day streak.`);
  if (stats.quiet?.length) parts.push(`Nobody trained on ${stats.quiet.join(" or ")} yet. That is the easiest gap to fill.`);
  if (stats.challenge) parts.push(`The challenge "${stats.challenge.title}" is at ${stats.challenge.progress} of ${stats.challenge.outOf}.`);
  return parts.join(" ");
}

export function fallbackSuggestion(stats) {
  const n = Math.max(1, stats.sharing);
  const base = Math.max(stats.weekDays, stats.prevWeekDays, n * 2);
  return { mode: "total", target: Math.min(300, Math.ceil(base * 1.15)), days: 7, why: "A little above the best recent week, so it stretches the group without being out of reach." };
}

/* ── Group plan templates ────────────────────────────────────────────────────── */

const ex = (name, sets, reps, muscles, note = "") => ({ name, sets, reps, muscles, note: note || "Controlled reps", kcal: sets * 8 });
const REST = { focus: "Rest", list: [] };

const FULL_A = [ex("Goblet Squat", 3, 10, "Legs"), ex("Push-up", 3, 10, "Chest"), ex("Dumbbell Row", 3, 10, "Back"), ex("Plank", 3, 30, "Core", "Seconds")];
const FULL_B = [ex("Romanian Deadlift", 3, 10, "Legs"), ex("Overhead Press", 3, 10, "Shoulders"), ex("Lat Pulldown", 3, 10, "Back"), ex("Glute Bridge", 3, 12, "Legs")];
const UPPER = [ex("Bench Press", 3, 8, "Chest"), ex("Barbell Row", 3, 8, "Back"), ex("Overhead Press", 3, 10, "Shoulders"), ex("Hammer Curl", 3, 12, "Arms"), ex("Triceps Pushdown", 3, 12, "Arms")];
const LOWER = [ex("Barbell Squat", 4, 8, "Legs"), ex("Romanian Deadlift", 3, 10, "Legs"), ex("Walking Lunge", 3, 12, "Legs"), ex("Calf Raise", 3, 15, "Legs"), ex("Plank", 3, 40, "Core", "Seconds")];
const PUSH = [ex("Bench Press", 4, 8, "Chest"), ex("Incline Dumbbell Press", 3, 10, "Chest"), ex("Overhead Press", 3, 10, "Shoulders"), ex("Lateral Raise", 3, 15, "Shoulders"), ex("Triceps Pushdown", 3, 12, "Arms")];
const PULL = [ex("Pull-up", 3, 8, "Back"), ex("Barbell Row", 3, 10, "Back"), ex("Seated Cable Row", 3, 12, "Back"), ex("Face Pull", 3, 15, "Shoulders"), ex("Barbell Curl", 3, 10, "Arms")];
const LEGS = [ex("Barbell Squat", 4, 8, "Legs"), ex("Leg Press", 3, 12, "Legs"), ex("Leg Curl", 3, 12, "Legs"), ex("Hip Thrust", 3, 10, "Legs"), ex("Calf Raise", 4, 15, "Legs")];

export const TEMPLATES = {
  beginner3: {
    title: "Beginner full body, 3 days",
    blurb: "Three full-body sessions with rest days between. A good start for anyone new.",
    days: [{ focus: "Full Body A", list: FULL_A }, REST, { focus: "Full Body B", list: FULL_B }, REST, { focus: "Full Body A", list: FULL_A }, REST, REST],
  },
  split4: {
    title: "Upper and lower, 4 days",
    blurb: "Two upper and two lower days. Balanced, and easy to fit around a busy week.",
    days: [{ focus: "Upper", list: UPPER }, { focus: "Lower", list: LOWER }, REST, { focus: "Upper", list: UPPER }, { focus: "Lower", list: LOWER }, REST, REST],
  },
  ppl6: {
    title: "Push, pull, legs, 6 days",
    blurb: "The classic six-day split for people who already train most days.",
    days: [{ focus: "Push", list: PUSH }, { focus: "Pull", list: PULL }, { focus: "Legs", list: LEGS }, { focus: "Push", list: PUSH }, { focus: "Pull", list: PULL }, { focus: "Legs", list: LEGS }, REST],
  },
};

/* A template as the seven stored rows: { day, focus, exercises:"Name (3x10 — note — ~24 kcal — Legs) ..." }. */
export const templateRows = (id) => {
  const t = TEMPLATES[id];
  if (!t) return null;
  return t.days.map((d, i) => ({ day: i + 1, focus: d.focus, exercises: toText(d.list) }));
};

export const templateList = () => Object.entries(TEMPLATES).map(([id, t]) => ({ id, title: t.title, blurb: t.blurb, days: t.days.filter((d) => d.list.length).length }));
