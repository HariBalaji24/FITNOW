import test from "node:test";
import assert from "node:assert/strict";
import { planProblems, sessionTarget } from "../utils/workout/generate.js";
import { evaluate, parseExercises } from "../utils/workout/review.js";
import { checkChallengeInput } from "../utils/grouplogic.js";

const day = (n, focus, exercises) => ({ day: n, focus, exercises });
const row = (n, focus, text) => ({ day: n, focus, exercises: text });
const ex = (name, sets = 4, reps = 10) => `${name} (${sets}x${reps} — note — ~32 kcal — Back)`;

test("plan check rejects an exercise that needs kit the person does not have", () => {
  const rows = [row(1, "Pull", [ex("Band Lat Pulldown"), ex("Band Row"), ex("Band Curl")].join(" "))];
  const bad = planProblems(rows, { equipment: "Resistance bands", duration: 30, frequency: 1 });
  assert.ok(bad.some((p) => /Pulldown/i.test(p)), bad.join("; "));
  const ok = planProblems([row(1, "Pull", [ex("Band Row", 3), ex("Band Curl", 3), ex("Band Pull-Apart", 3), ex("Band Squat", 3)].join(" "))], { equipment: "Resistance bands", duration: 30, frequency: 1 });
  assert.deepEqual(ok, []);
});

test("plan check rejects sessions far shorter than the goal", () => {
  const rows = [row(1, "Push", [ex("Push-up", 3), ex("Dips", 3), ex("Plank", 3)].join(" "))]; // about 30 minutes
  assert.ok(planProblems(rows, { equipment: "Full gym", duration: 120, frequency: 1 }).some((p) => /Sessions average/.test(p)));
});

test("session target scales with the minutes asked for", () => {
  assert.ok(sessionTarget(120).sets > sessionTarget(45).sets);
  assert.equal(sessionTarget(""), null);
});

test("a day cut down to two exercises scores worse, not better", () => {
  const full = (n, focus) => day(n, focus, parseExercises(["Squat", "Bench Press", "Row", "Press", "Curl", "Plank"].map((x) => ex(x, 3)).join(" ")));
  const prof = { duration: 60, frequency: 3, experience: "Intermediate" };
  const before = evaluate([full(1, "A"), full(2, "B"), full(3, "C"), day(4, "Rest", [])], prof).score;
  const after = evaluate([full(1, "A"), full(2, "B"), full(3, "C"), day(4, "D", parseExercises(ex("Squat", 3) + " " + ex("Row", 3)))], prof).score;
  assert.ok(after <= before, `${after} should not beat ${before}`);
});

test("a shared challenge target cannot exceed members x days", () => {
  assert.ok(checkChallengeInput({ mode: "total", target: 12, days: 7 }, 1).error);
  assert.equal(checkChallengeInput({ mode: "total", target: 7, days: 7 }, 1).target, 7);
  assert.equal(checkChallengeInput({ mode: "total", target: 12, days: 7 }, 2).target, 12);
});
