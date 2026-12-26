import { isRest } from "./review.js";
import { estMinutes } from "../coach/context.js";

/* The five quick adjustments on the Today page. Each one is plain code, not AI, so it is instant,
   free and always gives the same answer. They change TODAY only: the weekly plan is never touched. */

export const KINDS = ["short", "sore", "home", "equipment", "recovery"];
export const EQUIPMENT = ["barbell", "dumbbells", "machines", "bench", "pullup"];

const fmt = (e) => `${e.name} (${e.sets}x${e.reps} — ${e.note || "Your own exercise"} — ~${e.kcal ?? e.sets * 8} kcal — ${e.muscles || "Full body"}${e.userNote ? ` — ${e.userNote}` : ""})`;
export const toText = (list) => list.map(fmt).join(" ");

/* What an exercise needs, read from its name. Anything not matched counts as bodyweight. */
const NEEDS = [
  ["pullup", /pull-?up|chin-?up|hanging/i],
  ["barbell", /barbell|deadlift|ez.?bar|\bsmith\b|skull crusher|good morning|hip thrust/i],
  ["machines", /machine|cable|pulldown|pushdown|leg press|leg curl|leg extension|pec deck|lat pull|seated row|treadmill|elliptical|stair|rowing machine|stationary bike|spin bike|face pull|ab wheel/i],
  ["bench", /bench|incline|decline|dips?\b|preacher|step-?up/i],
  ["dumbbells", /dumbbell|\bdb\b|arnold|goblet|kettlebell|lateral raise|hammer curl|chest fly|\bfly\b|\brow\b|shrug|front raise|concentration|romanian/i],
];
export const needsOf = (name) => NEEDS.filter(([, re]) => re.test(name)).map(([k]) => k);

/* Bodyweight swaps, by main muscle group. Each group cycles through its list so no two swaps repeat. */
const BODYWEIGHT = {
  Chest: [["Push-up", 3, 12, "Chest to the floor, body in one line"], ["Wide Push-up", 3, 10, "Hands wider than shoulders"], ["Decline Push-up", 3, 8, "Feet on a chair or sofa"]],
  Back: [["Towel Row", 3, 12, "Loop a towel round a door handle, lean back and pull"], ["Superman Hold", 3, 12, "Lift chest and legs, squeeze the back"], ["Reverse Snow Angel", 3, 12, "Lie face down, sweep the arms slowly"]],
  Shoulders: [["Pike Push-up", 3, 8, "Hips high, head towards the floor"], ["Plank Shoulder Tap", 3, 16, "Hips still, tap the opposite shoulder"], ["Wall Handstand Hold", 3, 20, "Seconds, only if comfortable"]],
  Arms: [["Close-grip Push-up", 3, 10, "Elbows tight to the ribs, works triceps"], ["Chair Dip", 3, 10, "Hands on a stable chair"], ["Towel Curl", 3, 12, "Pull the towel up against your own leg"]],
  Legs: [["Bodyweight Squat", 3, 20, "Sit back, chest up"], ["Reverse Lunge", 3, 12, "Each leg, slow on the way down"], ["Single-leg Glute Bridge", 3, 12, "Each leg, squeeze at the top"], ["Wall Sit", 3, 40, "Seconds, thighs level with the floor"]],
  Core: [["Plank", 3, 40, "Seconds, ribs down, glutes tight"], ["Dead Bug", 3, 12, "Lower back stays on the floor"], ["Bicycle Crunch", 3, 20, "Slow and controlled"]],
  Cardio: [["High Knees", 3, 40, "Seconds on, 20 off"], ["Jumping Jacks", 3, 40, "Seconds on, 20 off"], ["Mountain Climbers", 3, 30, "Seconds, hips level"]],
  "Full body": [["Burpee", 3, 10, "Step back instead of jumping if needed"], ["Squat to Press", 3, 12, "Use a backpack or water bottles"], ["Inchworm", 3, 8, "Walk out to a plank and back"]],
};
const groupOf = (m) => {
  const s = String(m || "").toLowerCase();
  return Object.keys(BODYWEIGHT).find((g) => s.includes(g.toLowerCase())) || (/leg|quad|ham|glute|calf/.test(s) ? "Legs" : /bicep|tricep|forearm/.test(s) ? "Arms" : /lat|trap|rhomboid/.test(s) ? "Back" : /abs|abdom/.test(s) ? "Core" : "Full body");
};

/* Swaps every exercise that needs something the person lacks. Returns the new list and what changed. */
const swapMissing = (list, missing) => {
  const used = new Map();
  const names = new Set(list.map((e) => e.name.toLowerCase()));
  const swaps = [];
  const out = list.map((e) => {
    const needs = needsOf(e.name);
    if (!needs.some((n) => missing.includes(n))) return e;
    const g = groupOf(e.muscles);
    const options = BODYWEIGHT[g];
    let k = used.get(g) || 0;
    // skip a swap that is already somewhere else in the day
    while (k < options.length && names.has(options[k][0].toLowerCase())) k++;
    const pick = options[k % options.length];
    used.set(g, k + 1);
    names.add(pick[0].toLowerCase());
    swaps.push({ from: e.name, to: pick[0] });
    return { name: pick[0], sets: e.sets, reps: pick[2], note: pick[3], muscles: e.muscles || g };
  });
  return { list: out, swaps };
};

/* Keeps one movement per main muscle group first, then fills up, with 2 sets each. About 2 minutes a set. */
const tenMinutes = (list) => {
  const first = new Map();
  list.forEach((e, i) => !first.has(e.muscles) && first.set(e.muscles, i));
  const picked = [...first.values()].slice(0, 3);
  for (let i = 0; i < list.length && picked.length < 3; i++) if (!picked.includes(i)) picked.push(i);
  picked.sort((a, b) => a - b);
  return picked.map((i) => ({ ...list[i], sets: Math.min(2, list[i].sets) }));
};

const minutesFor = (list, quick) => (quick ? Math.max(5, list.reduce((n, e) => n + e.sets, 0) * 2) : estMinutes(list));

/* slot: { day, focus, exercises:[{name,sets,reps,note,muscles}] }. Returns the adjusted day, or { error }. */
export function adjust(slot, kind, opts = {}) {
  if (!slot || isRest(slot.focus, slot.exercises)) {
    if (kind === "recovery") return { error: "Today is already a rest day." };
    return { error: "Today is a rest day, so there is nothing to adjust." };
  }
  const base = slot.exercises;

  if (kind === "recovery") {
    const list = [
      { name: "Easy Walk", sets: 1, reps: 20, note: "Minutes at a pace where you can talk", muscles: "Cardio", kcal: 80 },
      { name: "Cat-Cow", sets: 2, reps: 10, note: "Slow, breathe with the movement", muscles: "Core", kcal: 10 },
      { name: "Hip Flexor Stretch", sets: 2, reps: 30, note: "Seconds each side", muscles: "Legs", kcal: 10 },
      { name: "Child's Pose", sets: 2, reps: 30, note: "Seconds, relax the shoulders", muscles: "Back", kcal: 10 },
    ];
    return { kind, label: "Recovery day", focus: "Recovery", list, minutes: 20, summary: `Today's ${slot.focus} session is skipped, and your weekly plan stays as it is. Walk and stretch instead.`, changes: [] };
  }

  if (kind === "short") {
    const list = tenMinutes(base);
    return { kind, label: "10-minute session", focus: slot.focus, list, minutes: minutesFor(list, true), summary: `${base.length} exercises cut to ${list.length}, 2 sets each, one for each main muscle group.`, changes: [] };
  }

  if (kind === "sore") {
    const list = base.map((e) => ({ ...e, sets: Math.max(2, Math.ceil(e.sets * 0.6)), note: e.note ? `${e.note}. Light, stop 3 reps short` : "Light, stop 3 reps short" }));
    return { kind, label: "Light session (sore)", focus: slot.focus, list, minutes: minutesFor(list), summary: "About 40% fewer sets, and every set stops 3 reps before failure. Move well, do not chase weight.", changes: [] };
  }

  if (kind === "home") {
    const r = swapMissing(base, ["barbell", "dumbbells", "machines", "bench", "pullup"]);
    return { kind, label: "At home", focus: slot.focus, list: r.list, minutes: minutesFor(r.list), summary: r.swaps.length ? `${r.swaps.length} gym exercise${r.swaps.length > 1 ? "s" : ""} swapped for bodyweight moves.` : "Everything on today's list already needs no equipment.", changes: r.swaps };
  }

  if (kind === "equipment") {
    const missing = (Array.isArray(opts.equipment) ? opts.equipment : []).filter((x) => EQUIPMENT.includes(x));
    if (!missing.length) return { error: "Pick the equipment you do not have." };
    const r = swapMissing(base, missing);
    if (!r.swaps.length) return { error: "Nothing on today's list needs that, so there is nothing to swap." };
    return { kind, label: "Without equipment", focus: slot.focus, list: r.list, minutes: minutesFor(r.list), summary: `${r.swaps.length} exercise${r.swaps.length > 1 ? "s" : ""} swapped for ones that do not need it.`, changes: r.swaps, equipment: missing };
  }

  return { error: "Unknown adjustment." };
}

/* One short, useful line. Rules, in order of importance; the first that applies wins. */
export function coachMessage({ restDay, adjustment, doneToday, total, streak = {}, weekCount = 0, goal = 4, plannedLeft = 0 }) {
  if (adjustment?.kind === "recovery") return "Recovery is training too. Walk, stretch, drink water and sleep early. Tomorrow you come back fresher.";
  if (adjustment?.kind === "sore") return "Sore is normal, pain is not. Keep it light today and finish feeling better than you started.";
  if (adjustment?.kind === "short") return "Ten honest minutes beat zero. It keeps the streak alive and the habit strong.";
  if (total > 0 && doneToday >= total) return `Done for today. ${streak.current > 1 ? `That is ${streak.current} days in a row. ` : ""}Eat well and sleep early.`;
  if (doneToday > 0) return `${total - doneToday} to go. You have already started, so finishing is the easy part.`;
  if (restDay) return "Rest day. Walk if you feel like it, eat your protein and get 7 to 8 hours of sleep.";
  if (weekCount >= goal) return `You already hit your ${goal}-day goal this week. Anything extra today is a bonus.`;
  if (streak.current >= 3) return `${streak.current} days in a row. Today protects the streak, so even a short session counts.`;
  if (plannedLeft > 0 && weekCount === 0) return "Fresh week. Your first session sets the tone, so keep it simple and start.";
  return "Start with the first exercise only. The rest follows once you are moving.";
}
