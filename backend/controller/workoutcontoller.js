import OpenAI from "openai";
import { db } from "../database/database.js";

// ─── OpenRouter Client ──────────────────────────────────────────────────────────

const openrouter = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.API_KEY,
});

const MODEL = "openai/gpt-oss-120b:free";

// ─── Helpers ────────────────────────────────────────────────────────────────────

function parseWorkoutTable(table) {
  const lines = table.split("\n").slice(2);
  const output = [];

  for (const line of lines) {
    if (!line.trim().startsWith("|")) continue;

    const cols = line
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    if (cols.length < 3) continue;

    const day = Number(cols[0]);
    const focus = cols[1];
    const exercises = cols[2];

    if (!isNaN(day) && focus && exercises) {
      output.push({ day, focus, exercises });
    }
  }

  return output;
}

function parseDietTable(table) {
  const lines = table.split("\n").slice(2);
  const result = [];

  for (const line of lines) {
    if (!line.trim().startsWith("|")) continue;

    const cols = line.split("|").map((c) => c.trim());

    const day = cols[1];
    const meals = cols[2];
    const totalcalories = cols[3];

    if (!day || !meals) continue;

    const breakfast = meals.split("Breakfast: ")[1]?.split(", Snack:")[0];
    const snack1 = meals.split("Snack: ")[1]?.split(", Lunch: ")[0];
    const lunch = meals.split("Lunch: ")[1]?.split(", Snack: ")[0];
    const snack2 = meals.split("Snack: ")[2]?.split(", Dinner: ")[0];
    const dinner = meals.split("Dinner: ")[1];

    result.push({
      day,
      breakfast: breakfast?.trim() ?? null,
      snack1: snack1?.trim() ?? null,
      lunch: lunch?.trim() ?? null,
      snack2: snack2?.trim() ?? null,
      dinner: dinner?.trim() ?? null,
      totalcalories: totalcalories?.replace("kcal", "cal")?.trim() ?? null,
    });
  }

  return result;
}

// ─── Controllers ────────────────────────────────────────────────────────────────

const userdetails = async (req, res) => {
  try {
    const { user_id } = req.params;

    const result = await db.query(
      "SELECT * FROM personalinfo WHERE user_id=$1",
      [user_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User details not found" });
    }

    return res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching user details:", error);
    return res.status(500).json({ message: "Error fetching user details" });
  }
};

const workoutrecommend = async (req, res) => {
  const { user_id } = req.params;
console.log("generating workout plan for user_id:", user_id);
  try {
    const {
      age, bmi, gender, height, weight,
      condition, location, frequency, duration, goal,
    } = req.body;

    const existing = await db.query(
      "SELECT * FROM workouts WHERE user_id=$1",
      [user_id]
    );

    if (existing.rows.length > 0) {
      return res.status(200).json({
        success: false,
        message: "Workout already exists",
        plan: existing.rows,
      });
    }

    const prompt = `
You are a certified personal trainer.

send a structured 30-day workout plan for a ${age}-year-old ${gender}, ${height} cm, ${weight} kg, BMI ${bmi}.
Training location: ${location}
Frequency: ${frequency} days/week
Session duration: ${duration} minutes
Goal: ${goal}
Medical condition: ${condition}

⚠️ CRITICAL OUTPUT RULES — FOLLOW STRICTLY ⚠️
1. OUTPUT MUST BE A SINGLE MARKDOWN TABLE.
2. NO explanations, NO reasoning, NO JSON, NO text before or after the table.
3. ONLY output rows of the table. NO extra commentary, NO surrounding backticks.

TABLE FORMAT (MUST FOLLOW EXACTLY):
| Day | Focus | Exercises |
|---|---|---|

Each Day must include:
- 6 exercises for regular workout days
- 6 light activities for Active Recovery
- "No exercises scheduled" for Rest days

Exercise format: Exercise Name (Sets x Reps — one-sentence description — ~XX kcal — Muscle Groups)

STRICT RULES:
- One sentence per description, no commas inside it
- Use commas ONLY to separate exercises in the cell
- No line breaks inside an exercise cell
- 30 days total
- Rotate the 7-day cycle: Upper Push → Lower Strength → Upper Pull → Core Stability → Full Body → Active Recovery → Rest
- Give variety of exercises per cycle
- No two consecutive days may have the same Focus
- Include exactly 30 rows
- Each row description must be at least 20 words
`.trim();

    const completion = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 6000,
      messages: [{ role: "user", content: prompt }],
    });

    const aiResponse = completion.choices[0].message.content;
    const parsed = parseWorkoutTable(aiResponse);

    if (parsed.length === 0) {
      return res.status(502).json({
        success: false,
        message: "AI returned an invalid or empty workout plan. Please try again.",
        parsed:parsed
      });
    }

    for (const day of parsed) {
      await db.query(
        "INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1, $2, $3, $4)",
        [user_id, day.day, day.focus, day.exercises]
      );
    }
console.log("Workout plan saved to database for user_id:", user_id);
    return res.status(201).json({
      success: true,
      message: "Workout plan generated successfully",
      plan: parsed,
    });
  } catch (error) {
    console.error("Error generating workout plan:", error);
    return res.status(500).json({ success: false, message: "Failed to generate plan" });
  }
};

const getallworkouts = async (req, res) => {
  try {
    const { user_id } = req.params;

    const result = await db.query(
      "SELECT * FROM workouts WHERE user_id=$1 ORDER BY day::int ASC",
      [user_id]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching workouts:", error);
    return res.status(500).json({ message: "Failed to fetch workouts" });
  }
};

const dietrecommend = async (req, res) => {
  const { user_id } = req.params;
console.log("generating diet plan for user_id:", user_id);
  try {
    const {
      age, gender, height, weight, condition,
      location, frequency, duration, goal, diet, meal, allergy,
    } = req.body;

    const already = await db.query(
      "SELECT * FROM diet WHERE user_id=$1",
      [user_id]
    );

    if (already.rows.length > 0) {
      return res.status(200).json({
        success: false,
        message: "Diet plan already exists",
        plan: already.rows,
      });
    }

    const prompt = `
You are a certified nutritionist.
send a structured 7-day diet plan for a ${age}-year-old ${gender}, ${height} cm, ${weight} kg located in ${location}.

Workout frequency: ${frequency} days/week
Workout duration: ${duration} minutes
Goal: ${goal}
Medical condition: ${condition}
Diet type: ${diet}
Meal preference: ${meal} (3 meals + 2 snacks/day)
Allergies: ${allergy}

STRICT OUTPUT FORMAT:
⚠️ OUTPUT MUST BE A SINGLE MARKDOWN TABLE
⚠️ NO text before or after the table
⚠️ EXACT 7 rows: Monday → Sunday
⚠️ Columns: Day | Meals | Total Calories
⚠️ Meals column must contain ALL 5 meals formatted as:
Breakfast: Meal Name (Portion — 1-line key benefit — ~___ kcal — Main nutrients), Snack: ..., Lunch: ..., Snack: ..., Dinner: ...

RULES:
- Indian foods only (based on user location)
- Every meal must include portion size, ~calories, and 1 benefit phrase
- Keep descriptions short and crisp
- No bold markers near the pipe divider

| Day | Meals | Total Calories |
| --- | --- | --- |
| Monday | ... | ... |
...
`.trim();

    const completion = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
    });

    const aiResponse = completion.choices[0].message.content;
    const parsed = parseDietTable(aiResponse);

    if (parsed.length === 0) {
      return res.status(502).json({
        success: false,
        message: "AI returned an invalid or empty diet plan. Please try again.",
      });
    }

    for (const day of parsed) {
      await db.query(
        `INSERT INTO diet (user_id, dayname, breakfast, snack1, lunch, snack2, dinner, totalcalories)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          user_id, day.day, day.breakfast, day.snack1,
          day.lunch, day.snack2, day.dinner, day.totalcalories,
        ]
      );
    }
    console.log("Diet plan saved to database for user_id:", user_id);
    return res.status(201).json({
      success: true,
      message: "Diet plan generated successfully",
      plan: parsed,
    });
  } catch (error) {
    console.error("Error generating diet plan:", error);
    return res.status(500).json({ success: false, message: "Failed to generate diet plan" });
  }
};

const getdiet = async (req, res) => {
  try {
    const { user_id } = req.params;

    const result = await db.query(
      `SELECT * FROM diet WHERE user_id=$1
       ORDER BY CASE dayname
         WHEN 'Monday'    THEN 1
         WHEN 'Tuesday'   THEN 2
         WHEN 'Wednesday' THEN 3
         WHEN 'Thursday'  THEN 4
         WHEN 'Friday'    THEN 5
         WHEN 'Saturday'  THEN 6
         WHEN 'Sunday'    THEN 7
       END`,
      [user_id]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching diet plan:", error);
    return res.status(500).json({ message: "Failed to fetch diet plan" });
  }
};

const workoutdone = async (req, res) => {
  const { user_id } = req.params;
  const { day, exercise, isdone, name } = req.body;

  try {
    const alreadyAdded = await db.query(
      "SELECT * FROM workoutdone WHERE day=$1 AND exercise=$2 AND user_id=$3",
      [day, exercise, user_id]
    );

    if (alreadyAdded.rows.length > 0) {
      await db.query(
        "UPDATE workoutdone SET isdone=$1 WHERE user_id=$2 AND day=$3 AND exercise=$4",
        [isdone, user_id, day, exercise]
      );
    } else {
      await db.query(
        "INSERT INTO workoutdone (user_id, day, exercise, isdone, exercisename) VALUES ($1, $2, $3, $4, $5)",
        [user_id, day, exercise, isdone, name]
      );
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error updating workout completion:", error);
    return res.status(500).json({ success: false, message: "Failed to update workout status" });
  }
};

const getchangedworkout = async (req, res) => {
  const { user_id } = req.params;
  const { day } = req.query;

  try {
    const result = await db.query(
      "SELECT * FROM workoutdone WHERE user_id=$1 AND day=$2 ORDER BY exercise ASC",
      [user_id, day]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "No workout completion data found for this day" });
    }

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