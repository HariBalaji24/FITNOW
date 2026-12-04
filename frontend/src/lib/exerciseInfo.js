import { ANATOMY } from "./anatomy";

/* Looks an exercise up in the muscle reference so a workout day can show how to do it and what it works. */
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const index = new Map();
for (const [group, parts] of Object.entries(ANATOMY)) {
  for (const p of parts) {
    for (const [name, cue] of p.exercises) {
      const k = norm(name);
      if (!index.has(k)) index.set(k, { cue, part: p.name, muscle: p.muscle, does: p.does, group });
    }
  }
}

export const exerciseInfo = (name) => {
  const k = norm(name);
  if (!k) return null;
  if (index.has(k)) return index.get(k);
  for (const [key, v] of index) if (k.includes(key) || key.includes(k)) return v;
  return null;
};

/* The parts of a muscle group ("Chest" -> Upper chest, Middle chest, Lower chest), for the overview. */
export const partsOf = (label) => {
  const g = Object.keys(ANATOMY).find((k) => k.toLowerCase() === String(label || "").toLowerCase());
  return g ? ANATOMY[g].map((p) => p.name) : [];
};

/* Equipment, rest, tempo, effort and an easier option, worked out from the exercise name. */
const has = (name, re) => re.test(String(name || "").toLowerCase());

export const equipmentOf = (name) => {
  if (has(name, /band/)) return "Resistance band";
  if (has(name, /barbell|bench press|deadlift|back squat|front squat|overhead press|\bohp\b/)) return "Barbell";
  if (has(name, /dumbbell|\bdb\b|goblet|curl|lateral raise|hammer/)) return "Dumbbells";
  if (has(name, /cable|pulldown|pushdown|machine|leg press|pec deck|leg extension|leg curl/)) return "Machine or cable";
  if (has(name, /kettlebell/)) return "Kettlebell";
  return "Bodyweight";
};

const COMPOUND = /squat|deadlift|press|row|pull.?up|chin.?up|lunge|dip|thrust|clean|snatch/;
export const restOf = (name) => (has(name, COMPOUND) ? "90 sec rest" : "60 sec rest");
export const tempoOf = (name) => (has(name, COMPOUND) ? "2 sec down · 1 sec pause · 1 sec up" : "3 sec down · 1 sec up");
export const effortOf = (name) => (has(name, COMPOUND) ? "RPE 7 to 8: leave 2 reps in reserve" : "RPE 8: leave 1 to 2 reps in reserve");

const EASIER = [
  [/push.?up/, "Knee push-ups, or hands on a raised bench"],
  [/pull.?up|chin.?up/, "Band-assisted pull-ups or a lat pulldown"],
  [/squat/, "Box squat to a bench, or a shallower range"],
  [/lunge/, "Split squat holding a wall or rail"],
  [/deadlift/, "Lighter weight, or a Romanian deadlift with dumbbells"],
  [/dip/, "Bench dips with feet flat"],
  [/plank/, "Plank on your knees"],
  [/bench press|chest press/, "Dumbbell press with lighter weights"],
  [/row/, "Seated cable or band row"],
  [/press/, "Seated dumbbell press with lighter weights"],
];
export const easierOf = (name) => EASIER.find(([re]) => re.test(String(name || "").toLowerCase()))?.[1] ?? "Cut the weight or reps by a third and keep the form clean";

export const demoUrl = (name) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name} proper form`)}`;

/* Cleans a note from the plan: strips markup and quotes, joins broken lines, capitalises and ends with a full stop. */
export const tidy = (text) => {
  const t = String(text || "")
    .replace(/[*_`"“”{}]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:.\-–—]+|[\s,;:\-–—]+$/g, "")
    .trim();
  if (!t) return "";
  const s = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(s) ? s : `${s}.`;
};
