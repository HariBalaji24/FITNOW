import { db } from "../database/database.js";
import { cachedAI } from "../utils/ai/cache.js";
import { todayIST } from "../utils/time.js";
import { planProblems, sessionTarget } from "../utils/workout/generate.js";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// ─── Helpers ────────────────────────────────────────────────────────────────────

/* Markdown table -> [{ day, focus, exercises }], one row per day 1-7, in order.
   Repeated or out-of-range days from the model are dropped. */
export function parseWorkoutTable(table) {
  const byDay = new Map();
  for (const line of String(table).split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").map((c) => c.trim()).filter((c) => c.length > 0);
    if (cols.length < 3) continue;
    const day = Number(String(cols[0]).replace(/[^0-9]/g, ""));
    const focus = cols[1].replace(/\*/g, "").trim();
    let exercises = cols[2].replace(/\*/g, "").trim();
    if (!Number.isInteger(day) || day < 1 || day > 7 || !focus || !exercises || byDay.has(day)) continue;
    if (/rest/i.test(focus) && !exercises.includes("(")) exercises = "No exercises scheduled";
    byDay.set(day, { day, focus, exercises });
  }
  return [...byDay.values()].sort((a, b) => a.day - b.day);
}

/* Markdown table -> one row per weekday, with the five meals split out. */
export function parseDietTable(table) {
  const byDay = new Map();
  for (const line of String(table).split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").map((c) => c.trim());
    const rawDay = (cols[1] || "").replace(/\*/g, "").trim();
    const day = WEEKDAYS.find((w) => w.toLowerCase() === rawDay.toLowerCase());
    const meals = (cols[2] || "").replace(/\*/g, "");
    if (!day || !meals || byDay.has(day)) continue;

    const part = (label, next, nth = 1) => meals.split(`${label}: `)[nth]?.split(next)[0]?.trim() || null;
    byDay.set(day, {
      day,
      breakfast: part("Breakfast", ", Snack:"),
      snack1: part("Snack", ", Lunch:"),
      lunch: part("Lunch", ", Snack:"),
      snack2: part("Snack", ", Dinner:", 2),
      dinner: meals.split("Dinner: ")[1]?.trim() || null,
      totalcalories: (cols[3] || "").replace(/\*/g, "").replace("kcal", "cal").trim() || null,
    });
  }
  return WEEKDAYS.filter((d) => byDay.has(d)).map((d) => byDay.get(d));
}

/* Plans are always built from the profile saved on the server, never from what the browser sends. */
const loadProfile = async (userId) =>
  (await db.query("SELECT * FROM personalinfo WHERE user_id=$1", [userId])).rows[0] || null;

const or = (v, fallback = "not given") => (v === null || v === undefined || v === "" ? fallback : v);

// ─── Controllers ────────────────────────────────────────────────────────────────

const userdetails = async (req, res) => {
  try {
    const profile = await loadProfile(req.userId);
    if (!profile) return res.status(404).json({ message: "User details not found" });
    return res.status(200).json(profile);
  } catch (error) {
    console.error("Error fetching user details:", error);
    return res.status(500).json({ message: "Error fetching user details" });
  }
};

const workoutrecommend = async (req, res) => {
  const userId = req.userId;
  try {
    const existing = await db.query("SELECT 1 FROM workouts WHERE user_id=$1 LIMIT 1", [userId]);
    if (existing.rows.length > 0) {
      return res.status(200).json({ success: true, message: "Workout plan already exists" });
    }
    const p = await loadProfile(userId);
    if (!p) return res.status(400).json({ success: false, message: "Fill in your profile first" });

    const target = sessionTarget(p.duration);
    const prompt = `
You are a certified personal trainer.

Write a 7-day workout plan for a ${or(p.age, "?")}-year-old ${or(p.gender, "person")}, ${or(p.height, "?")} cm, ${or(p.weight, "?")} kg, BMI ${or(p.bmi, "?")}.
Training location: ${or(p.location)}
Training days per week: ${or(p.frequency)} (the other days are Rest)
Session duration: ${or(p.duration)} minutes
Goal: ${or(p.goal)}
Medical condition: ${or(p.condition, "none")}
Training experience: ${or(p.experience)}
Equipment available: ${or(p.equipment)}
Injuries or areas to protect: ${or(p.injury, "none")}
Daily activity: ${or(p.activity)}
Target weight: ${p.targetweight ? p.targetweight + " kg" : "not given"}
Choose exercises that suit this experience level. Use ONLY the equipment listed above (if it says "Full gym", anything found in a gym is allowed; if it says "Bodyweight only", use no equipment). Do not assume any anchor point, cable station, machine or bar unless it is listed: with only resistance bands, use band exercises that need no anchor (band rows seated, band presses, band squats, band pull-aparts) and never a pulldown. Avoid any exercise that loads an injured or sore area listed above. Adjust intensity for the medical conditions listed.

CRITICAL OUTPUT RULES
1. OUTPUT MUST BE A SINGLE MARKDOWN TABLE.
2. NO explanations, NO text before or after the table, NO surrounding backticks.

TABLE FORMAT (MUST FOLLOW EXACTLY):
| Day | Focus | Exercises |
|---|---|---|

- Exactly 7 rows, Day 1 to Day 7.
- Exactly ${or(p.frequency, 4)} training days; every other day has Focus "Rest" and Exercises "No exercises scheduled".
- ${target ? `Each training day must take about ${p.duration} minutes: ${target.exercises} exercises with about ${target.sets} working sets in total (around ${target.perExercise} sets each).` : "5 or 6 exercises on each training day."}
- Exercise format: Exercise Name (Sets x Reps — one-sentence description — ~XX kcal — Muscle Groups)
- Separate exercises with ", ". No commas or parentheses inside a description. No line breaks inside a cell.
- No two training days in a row with the same Focus.
`.trim();

    let parsed;
    try {
      ({ result: parsed } = await cachedAI({
        kind: "workout",
        prompt,
        maxTokens: 6000,
        timeoutMs: 120000,
        parse: parseWorkoutTable,
        // a full week, days 1-7, that fits the equipment and the session length; otherwise the next model tries
        accept: (rows) => {
          if (!Array.isArray(rows) || rows.length !== 7) return false;
          const problems = planProblems(rows, p);
          if (problems.length) console.warn("Workout plan rejected:", problems.join("; "));
          return problems.length === 0;
        },
      }));
    } catch (err) {
      console.error(err.message);
      return res.status(502).json({
        success: false,
        message: "No AI model could build your workout plan right now. Please try again in a minute.",
      });
    }

    /* Two requests at once (two tabs, a retry) must not create the week twice:
       the unique (user_id, day) index makes the second insert a no-op. */
    for (const day of parsed) {
      await db.query(
        `INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, day) DO NOTHING`,
        [userId, day.day, day.focus, day.exercises]
      );
    }
    return res.status(201).json({ success: true, message: "Workout plan generated" });
  } catch (error) {
    console.error("Error generating workout plan:", error);
    return res.status(500).json({ success: false, message: "Failed to generate plan" });
  }
};

const getallworkouts = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, day, focus, exercises, createdat FROM workouts WHERE user_id=$1 ORDER BY day ASC",
      [req.userId]
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching workouts:", error);
    return res.status(500).json({ message: "Failed to fetch workouts" });
  }
};

const dietrecommend = async (req, res) => {
  const userId = req.userId;
  try {
    const already = await db.query("SELECT 1 FROM diet WHERE user_id=$1 LIMIT 1", [userId]);
    if (already.rows.length > 0) {
      return res.status(200).json({ success: true, message: "Diet plan already exists" });
    }
    const p = await loadProfile(userId);
    if (!p) return res.status(400).json({ success: false, message: "Fill in your profile first" });

    const prompt = `
You are a certified nutritionist.
Write a 7-day diet plan for a ${or(p.age, "?")}-year-old ${or(p.gender, "person")}, ${or(p.height, "?")} cm, ${or(p.weight, "?")} kg.

Workout frequency: ${or(p.frequency)} days/week
Workout duration: ${or(p.duration)} minutes
Goal: ${or(p.goal)}
Medical condition: ${or(p.condition, "none")}
Diet type: ${or(p.diet)}
Cuisine: ${or(p.meal)} (3 meals + 2 snacks a day)
Allergies and foods to avoid: ${or(p.allergy, "none")} (NEVER use any of these or anything made with them)
Daily activity: ${or(p.activity)}
Target weight: ${p.targetweight ? p.targetweight + " kg" : "not given"}

STRICT OUTPUT FORMAT:
- A single markdown table, no text before or after it
- Exactly 7 rows: Monday to Sunday, the day written as a plain word
- Columns: Day | Meals | Total Calories
- The Meals column lists all 5 meals exactly like this:
Breakfast: Meal Name (Portion — key benefit — ~___ kcal), Snack: ..., Lunch: ..., Snack: ..., Dinner: ...

RULES:
- Follow the diet type, cuisine, allergies and medical conditions strictly (for example, choose lower-sugar meals for diabetes and lower-salt meals for hypertension)
- Every meal has a portion size, ~calories and one benefit
- No bold markers

| Day | Meals | Total Calories |
| --- | --- | --- |
`.trim();

    let parsed;
    try {
      ({ result: parsed } = await cachedAI({
        kind: "diet",
        prompt,
        maxTokens: 3000,
        parse: parseDietTable,
        accept: (rows) => Array.isArray(rows) && rows.length === 7 && rows.every((r) => r.breakfast && r.lunch && r.dinner),
      }));
    } catch (err) {
      console.error(err.message);
      return res.status(502).json({
        success: false,
        message: "No AI model could build your diet plan right now. Please try again in a minute.",
      });
    }

    for (const day of parsed) {
      await db.query(
        `INSERT INTO diet (user_id, dayname, breakfast, snack1, lunch, snack2, dinner, totalcalories)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id, dayname) DO NOTHING`,
        [userId, day.day, day.breakfast, day.snack1, day.lunch, day.snack2, day.dinner, day.totalcalories]
      );
    }
    return res.status(201).json({ success: true, message: "Diet plan generated" });
  } catch (error) {
    console.error("Error generating diet plan:", error);
    return res.status(500).json({ success: false, message: "Failed to generate diet plan" });
  }
};

const getdiet = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT * FROM diet WHERE user_id=$1
       ORDER BY array_position(ARRAY['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], dayname), id`,
      [req.userId]
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching diet plan:", error);
    return res.status(500).json({ message: "Failed to fetch diet plan" });
  }
};

/* Ticking is per calendar day: Day 1 done this Monday can be done again next week,
   and un-ticking only changes today's record, never past days. */
const workoutdone = async (req, res) => {
  const day = Number(req.body.day);
  const exercise = Number(req.body.exercise);
  const isdone = req.body.isdone === true;
  const name = String(req.body.name || "").slice(0, 120) || null;
  if (!Number.isInteger(day) || day < 1 || !Number.isInteger(exercise) || exercise < 0) {
    return res.status(400).json({ success: false, message: "Unknown exercise" });
  }
  try {
    await db.query(
      `INSERT INTO workoutdone (user_id, day, exercise, isdone, exercisename, done_on)
       VALUES ($1, $2, $3, $4, $5, $6::date)
       ON CONFLICT (user_id, day, exercise, done_on)
       DO UPDATE SET isdone=EXCLUDED.isdone, exercisename=EXCLUDED.exercisename, updatedat=NOW()`,
      [req.userId, day, exercise, isdone, name, todayIST()]
    );
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error updating workout completion:", error);
    return res.status(500).json({ success: false, message: "Failed to update workout status" });
  }
};

/* Today's ticks for one plan day. An empty list is a normal answer, not an error. */
const getchangedworkout = async (req, res) => {
  const day = Number(req.query.day);
  if (!Number.isInteger(day)) return res.status(400).json({ message: "Unknown day" });
  try {
    const result = await db.query(
      `SELECT exercise, isdone, exercisename FROM workoutdone
       WHERE user_id=$1 AND day=$2 AND done_on=$3::date ORDER BY exercise ASC`,
      [req.userId, day, todayIST()]
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching workout completion:", error);
    return res.status(500).json({ message: "Failed to fetch workout data" });
  }
};

// ─── Exports ────────────────────────────────────────────────────────────────────

export default {
  workoutrecommend,
  userdetails,
  getallworkouts,
  dietrecommend,
  getdiet,
  workoutdone,
  getchangedworkout,
};
