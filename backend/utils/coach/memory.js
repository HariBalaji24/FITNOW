import { db } from "../../database/database.js";
import { isRest } from "../workout/review.js";
import { loadCoachData, estMinutes, overloadHints, WEEKDAYS, dayNum, DAY_MS } from "./context.js";

/* The coach's memory: a short summary of the person, written by code (never by the AI) from their FitNow data,
   stored in `coach_memory` and sent with every question instead of the raw rows.
   It holds only slow-changing facts. Anything about "today" is fetched fresh per question (see coachretrieval.js). */

const FRESH_MS = 12 * 60 * 60 * 1000;
export const MEMORY_VERSION = 1;

const kcalOf = (t) => Number(String(t ?? "").match(/(\d+)\s*k?cal/i)?.[1]) || null;
const missingTable = (err) => err?.code === "42P01";

/* Pure: full coach data in, memory text out. */
export function buildMemory(c) {
  const p = c.profile;
  const out = [];

  out.push(
    p
      ? `PROFILE: ${[
          p.age && `${p.age}y`,
          p.gender,
          p.height && `${p.height}cm`,
          p.weight && `${p.weight}kg${p.targetweight ? ` (target ${p.targetweight})` : ""}`,
          p.goal && `goal ${p.goal}`,
          p.experience,
          p.equipment && `equipment: ${p.equipment}`,
          p.frequency && `${p.frequency} days/wk`,
          p.duration && `${p.duration} min sessions`,
        ]
          .filter(Boolean)
          .join(", ")}. Protect: ${p.injury || "none"}. Condition: ${p.condition || "none"}. Diet: ${p.diet || "?"}, ${p.meal || "?"} cuisine. ALLERGIES: ${p.allergy || "none"}.`
      : "PROFILE: not filled in."
  );

  out.push(
    "PLAN (day 1 = Monday): " +
      (c.plan.length ? c.plan.map((d) => (isRest(d.focus, d.exercises) ? `D${d.day} Rest` : `D${d.day} ${d.focus} ${estMinutes(d.exercises)}m`)).join(" | ") : "none")
  );

  const cals = c.diet.map((d) => kcalOf(d.totalcalories)).filter(Boolean);
  out.push(`DIET: ${c.diet.length ? `${c.diet.length} days planned${cals.length ? `, about ${Math.round(cals.reduce((a, b) => a + b, 0) / cals.length)} cal a day` : ""}` : "no meal plan"}.`);

  // Training pattern over the last 21 days
  const dates = [...c.doneDates].sort();
  const goal = c.goal ?? (Number(p?.frequency) >= 1 ? Number(p.frequency) : 4);
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dates) byDow[(new Date(dayNum(d) * DAY_MS).getUTCDay() + 6) % 7]++;
  const usual = byDow.map((n, i) => [n, i]).filter(([n]) => n >= 2).map(([, i]) => WEEKDAYS[i].slice(0, 3));
  out.push(`TRAINING (last 21 days): ${dates.length} session days (${(dates.length / 3).toFixed(1)}/wk) against a goal of ${goal}/wk${usual.length ? `; usual days ${usual.join(", ")}` : ""}.`);

  // Strength: best set per exercise, plus what is ready to progress
  const best = new Map();
  for (const r of c.sets) {
    const b = best.get(r.exercise);
    if (!b || r.weight > b.weight || (r.weight === b.weight && r.reps > b.reps)) best.set(r.exercise, { weight: r.weight, reps: r.reps });
  }
  const top = [...best.entries()].sort((a, b) => b[1].weight - a[1].weight).slice(0, 5);
  const sessions = {};
  for (const r of c.sets) {
    const list = (sessions[r.exercise] ||= []);
    let s = list.find((x) => x.on === r.on);
    if (!s) list.push((s = { on: r.on, sets: [] }));
    s.sets.push({ reps: r.reps, weight: r.weight });
  }
  const ready = overloadHints(sessions, c.plan)
    .filter((h) => h.includes("READY"))
    .map((h) => h.split(":")[0]);
  out.push(
    c.sets.length
      ? `STRENGTH (best sets, 45 days): ${top.map(([n, b]) => `${n} ${b.weight ? `${b.weight}kg` : "BW"}x${b.reps}`).join("; ")}${ready.length ? `. Ready to progress: ${ready.join(", ")}` : ""}.`
      : "STRENGTH: no sets logged yet."
  );

  // Trends
  const bits = [];
  if (c.metrics.length >= 2) {
    const [latest, ...rest] = c.metrics;
    const oldest = rest[rest.length - 1];
    if (latest.weight != null && oldest.weight != null) bits.push(`body weight ${oldest.weight} -> ${latest.weight}kg (${(latest.weight - oldest.weight).toFixed(1)}) ${oldest.on} to ${latest.on}`);
  }
  const vol = (from, to) => c.sets.filter((r) => dayNum(r.on) >= from && dayNum(r.on) < to).reduce((n, r) => n + r.weight * r.reps, 0);
  if (c.sets.length) bits.push(`kg lifted this week ${Math.round(vol(c.weekStart, c.weekStart + 7))} vs last ${Math.round(vol(c.weekStart - 7, c.weekStart))}`);
  out.push(`TRENDS: ${bits.length ? bits.join("; ") : "not enough data yet"}.`);

  const r = c.review;
  out.push(r ? `PLAN REVIEW: ${r.score}/100 (${r.grade}). Warnings: ${(r.issues || []).map((i) => `${i.title} [${i.severity}]`).join("; ") || "none"}.` : "PLAN REVIEW: not run yet.");

  return out.join("\n");
}

export async function invalidateMemory(userId) {
  if (!userId) return;
  try {
    await db.query("UPDATE coach_memory SET stale=true WHERE user_id=$1", [userId]);
  } catch (err) {
    if (!missingTable(err)) console.error("memory invalidate failed:", err.message);
  }
}

/* Returns { text, data }. `data` is set only when the memory had to be rebuilt (so everything is already loaded). */
export async function getMemory(userId) {
  let row = null;
  try {
    row = (await db.query("SELECT memory, version, stale, updated_at FROM coach_memory WHERE user_id=$1", [userId])).rows[0] || null;
  } catch (err) {
    if (!missingTable(err)) throw err;
  }
  const fresh = row && !row.stale && row.version === MEMORY_VERSION && Date.now() - new Date(row.updated_at).getTime() < FRESH_MS;
  if (fresh) return { text: row.memory, data: null, rebuilt: false };

  const data = await loadCoachData(userId);
  const text = buildMemory(data);
  try {
    await db.query(
      `INSERT INTO coach_memory (user_id, memory, version, stale, updated_at) VALUES ($1,$2,$3,false,NOW())
       ON CONFLICT (user_id) DO UPDATE SET memory=EXCLUDED.memory, version=EXCLUDED.version, stale=false, updated_at=NOW()`,
      [userId, text, MEMORY_VERSION]
    );
  } catch (err) {
    if (!missingTable(err)) console.error("memory save failed:", err.message);
  }
  return { text, data, rebuilt: true };
}


