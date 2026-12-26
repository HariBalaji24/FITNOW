import { parseExercises, equipmentLimit, isRest } from "./review.js";

/* ── Checks on a generated plan ──────────────────────────────────────────────────
   A plan only counts when it respects the equipment the person listed and roughly fits their
   session length. cachedAI hands a failing answer to the next model, so this is the "regenerate". */
const MIN_PER_SET = 2.5; // same estimate the plan review uses
const WARMUP = 8;

/* How big a session of `minutes` should be: total sets and a sensible number of exercises. */
export const sessionTarget = (minutes) => {
  const m = Number(minutes);
  if (!(m > 0)) return null;
  const sets = Math.max(6, Math.round((m - WARMUP) / MIN_PER_SET));
  const exercises = Math.min(12, Math.max(3, Math.round(sets / 4)));
  return { sets, exercises, perExercise: Math.max(2, Math.round(sets / exercises)) };
};

export const planProblems = (rows, profile) => {
  const problems = [];
  const limit = equipmentLimit(profile.equipment);
  const minutes = [];
  for (const row of rows) {
    const list = parseExercises(row.exercises);
    if (isRest(row.focus, list)) continue;
    if (limit) {
      const bad = list.filter((e) => limit.test(e.name)).map((e) => e.name);
      if (bad.length) problems.push(`Day ${row.day} needs missing equipment: ${bad.join(", ")}`);
    }
    minutes.push(list.reduce((n, e) => n + e.sets, 0) * MIN_PER_SET + WARMUP);
  }
  const target = Number(profile.duration);
  if (target > 0 && minutes.length) {
    const avg = minutes.reduce((a, b) => a + b, 0) / minutes.length;
    if (avg < target * 0.7 || avg > target * 1.35) problems.push(`Sessions average ${Math.round(avg)} min, not ${target}`);
  }
  const wanted = Number(profile.frequency);
  if (wanted > 0 && minutes.length !== wanted) problems.push(`${minutes.length} training days, not ${wanted}`);
  return problems;
};
