import { db } from "../database/database.js";
import { askAI } from "../utils/ai/client.js";
import { parseModelJSON } from "../utils/ai/parse.js";
import { todayIST } from "../utils/time.js";
import { parseExercises, isRest, evaluate, shapeReview, EVIDENCE_NOTES, GROUPS } from "../utils/workout/review.js";

export { parseExercises };

/* Custom workout plans and the review of any plan.
   A plan is stored exactly like an AI plan: one row per day in `workouts`, with the
   exercises as "Name (4x8 — note — ~256 kcal — Chest) Next (...)" so the workout pages,
   ticking, progress and groups all work on it unchanged. */

export const clean = (s, max) =>
  String(s ?? "")
    .replace(/[()"{}|\n\r]/g, " ")
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const loadDays = async (userId) => {
  const r = await db.query(
    "SELECT day, focus, exercises FROM workouts WHERE user_id=$1 AND day::int <= 7 ORDER BY day::int ASC",
    [userId]
  );
  return r.rows.map((row) => ({
    day: Number(row.day),
    focus: row.focus,
    exercises: parseExercises(row.exercises),
  }));
};

const getProfile = async (userId) => {
  const r = await db.query("SELECT * FROM personalinfo WHERE user_id=$1", [userId]);
  return r.rows[0] || {};
};

const planText = (days) =>
  days
    .map((d) =>
      isRest(d.focus, d.exercises)
        ? `Day ${d.day}: ${d.focus || "Rest"} (rest)`
        : `Day ${d.day}: ${d.focus}\n` +
          d.exercises.map((e) => `  - ${e.name}: ${e.sets} sets x ${e.reps} reps${e.muscles ? ` [${e.muscles}]` : ""}`).join("\n")
    )
    .join("\n");

const str = (x, n) => String(x ?? "").trim().slice(0, n);

/* Which way the volume advice should point, decided from the findings so the AI cannot argue both. */
const volumeDirection = (ev) => {
  const low = ev.issues.some((i) => /^Low weekly volume/.test(i.title));
  const high = ev.issues.some((i) => /^Very high volume/.test(i.title));
  const long = ev.issues.some((i) => i.title === "Sessions run long");
  const short = ev.issues.some((i) => i.title === "Sessions are short" || i.title === "A training day is too thin");
  if (short || (low && !high && !long)) return "ADD volume where it is low. Never suggest cutting sets or exercises.";
  if (high || long) return "REDUCE volume where it is too high. Never suggest adding sets or exercises.";
  return "Leave volume as it is. Do not suggest adding or cutting sets.";
};

const ADDS = /\b(add|increase|raise|more)\b[^.]*\bsets?\b/i;
const CUTS = /\b(cut|reduce|trim|lower|drop|remove|fewer)\b[^.]*\b(sets?|volume|exercises?)\b/i;

const tidyNarrative = (j) => {
  const suggestions = (Array.isArray(j.suggestions) ? j.suggestions : [])
    .slice(0, 6)
    .map((s) => ({ title: str(s?.title, 90), detail: str(s?.detail, 320) }))
    .filter((s) => s.title && s.detail);
  // Reject advice that tells the client to add sets in one place and cut volume in another
  const all = suggestions.map((s) => `${s.title}. ${s.detail}`);
  if (all.some((t) => ADDS.test(t)) && all.some((t) => CUTS.test(t))) return null;
  const verdict = str(j.verdict, 200);
  const summary = str(j.summary, 600);
  return verdict && summary && suggestions.length ? { verdict, summary, suggestions } : null;
};

/* The score and every finding come from the rules. The AI writes the summary and the plan-specific fixes. */
const buildReview = async (userId) => {
  const days = await loadDays(userId);
  if (days.length === 0) return { error: "no-plan" };
  const profile = await getProfile(userId);
  const ev = evaluate(days, profile);
  const s = ev.stats;

  const findings = [...ev.issues, ...ev.good]
    .map((f) => `- [${f.kind === "good" ? "STRENGTH" : `ISSUE, ${f.sev}`}] ${f.title}: ${f.detail}`)
    .join("\n");

  const prompt = `You are a certified strength and conditioning coach writing the review of a client's weekly plan. Be precise, professional and plain. No filler, no hype.

CLIENT
- Age ${profile.age ?? "?"}, ${profile.gender ?? "?"}, BMI ${profile.bmi ?? "?"}
- Goal: ${profile.goal ?? "not given"}; experience: ${profile.experience ?? "not given"}
- Equipment: ${profile.equipment ?? "not given"}
- Wants ${profile.frequency ?? "?"} days a week, ${profile.duration ?? "?"} minutes a session
- Injury or area to protect: ${profile.injury ?? "none"}; health condition: ${profile.condition ?? "none"}

PLAN
${planText(days)}

MEASURED FROM THE PLAN (already worked out, do not recalculate)
- Training days ${s.trainingDays}, rest days ${s.restDays}, about ${s.avgMinutes} minutes a session, average ${s.avgReps} reps a set
- Weekly sets: ${GROUPS.map((k) => `${k} ${s.groups[k]}`).join(", ")}
- Overall score ${ev.score}/100 (${ev.grade}); category scores: ${Object.values(ev.categories).map((c) => `${c.label} ${c.score}`).join(", ")}

FINDINGS FROM THE REVIEW RULES
${findings}

EVIDENCE YOU MAY RELY ON (cite nothing else as research)
${EVIDENCE_NOTES.map((n) => `- ${n}`).join("\n")}

TASK
Write:
1. "verdict": one sentence, the overall judgement.
2. "summary": 2 to 3 sentences that explain the score using the findings above and the client's goal.
3. "suggestions": up to 5 concrete changes, most important first. Each must follow from a finding above, name specific exercises, sets or days from this plan, and respect the client's equipment and injury. Never suggest an exercise that needs equipment the client does not have.

VOLUME DIRECTION (follow exactly, one direction only): ${volumeDirection(ev)}
Never tell the client to add sets in one place and cut volume in another. Never suggest shrinking a training day below 4 exercises, and never suggest changes that move a session further from their ${profile.duration ?? "target"}-minute goal.

Rules: do not change the score or invent numbers, studies or statistics. Not medical advice.

Reply with ONLY this JSON, nothing else:
{"verdict": "...", "summary": "...", "suggestions": [{"title": "<short>", "detail": "<one or two sentences>"}]}`;

  let narrative = null;
  let source = "ai";
  try {
    ({ result: narrative } = await askAI({
      messages: [{ role: "user", content: prompt }],
      maxTokens: 1500,
      timeoutMs: 90000,
      validate: (text) => {
        const j = parseModelJSON(text);
        return j ? tidyNarrative(j) : null;
      },
    }));
  } catch (err) {
    console.error("AI narrative failed, using the rule-based advice:", err.message);
    source = "rules";
  }
  return { review: shapeReview(ev, narrative, source), stats: ev.stats };
};

const fail = (res, err, msg = "Something went wrong") => {
  console.error(msg, err);
  res.status(500).json({ message: msg });
};

/* ── Routes ──────────────────────────────────────────────────────────────────── */

export const getStructuredPlan = async (req, res) => {
  try {
    res.json({ days: await loadDays(req.userId) });
  } catch (err) {
    fail(res, err, "Could not load your plan");
  }
};

export const saveCustomPlan = async (req, res) => {
  try {
    const input = Array.isArray(req.body.days) ? req.body.days : null;
    if (!input || input.length < 2 || input.length > 7) {
      return res.status(400).json({ message: "A plan needs between 2 and 7 days" });
    }

    const days = [];
    for (let i = 0; i < input.length; i++) {
      const d = input[i];
      const focus = clean(d.focus, 30);
      if (!focus) return res.status(400).json({ message: `Day ${i + 1} needs a focus, for example Push or Rest` });
      const list = Array.isArray(d.exercises) ? d.exercises : [];
      const rest = /^rest$/i.test(focus);
      const items = [];
      if (!rest) {
        if (list.length < 1 || list.length > 15) {
          return res.status(400).json({ message: `Day ${i + 1} needs 1 to 15 exercises` });
        }
        for (const e of list) {
          const name = clean(e.name, 60);
          const sets = Math.round(Number(e.sets));
          const reps = Math.round(Number(e.reps));
          if (!name || !(sets >= 1 && sets <= 10) || !(reps >= 1 && reps <= 100)) {
            return res.status(400).json({ message: `Check the exercises on day ${i + 1}: a name, 1-10 sets and 1-100 reps` });
          }
          const note = clean(e.note, 90) || "Your own exercise";
          const muscle = clean(e.muscle, 30) || "Full body";
          const memo = clean(e.userNote, 120);
          items.push(`${name} (${sets}x${reps} — ${note} — ~${sets * 8} kcal — ${muscle}${memo ? ` — ${memo}` : ""})`); // ~8 kcal a set including rest
        }
      }
      days.push({ day: i + 1, focus, exercises: rest ? "No exercises scheduled" : items.join(" ") });
    }
    if (days.filter((d) => !/^rest$/i.test(d.focus)).length < 2) {
      return res.status(400).json({ message: "Plan at least two training days" });
    }

    /* A new plan replaces the old one. Past ticks stay (they are dated, and feed the streak,
       progress and groups); only today's ticks are cleared, since they belong to the old exercises. */
    await db.query("DELETE FROM workoutdone WHERE user_id=$1 AND done_on=$2::date", [req.userId, todayIST()]);
    await db.query("DELETE FROM workouts WHERE user_id=$1", [req.userId]);
    for (const d of days) {
      await db.query("INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1,$2,$3,$4)", [
        req.userId,
        d.day,
        d.focus,
        d.exercises,
      ]);
    }
    await db.query("DELETE FROM plan_reviews WHERE user_id=$1", [req.userId]);
    res.status(201).json({ ok: true, days: days.length });
  } catch (err) {
    fail(res, err, "Could not save your plan");
  }
};

/* Edits one day of the current plan (AI or custom): add, remove or change its exercises.
   Today's ticks follow their exercise by name, so removing one does not tick another. */
export const saveDay = async (req, res) => {
  try {
    const day = Number(req.params.day);
    const list = Array.isArray(req.body.exercises) ? req.body.exercises : null;
    if (!Number.isInteger(day) || day < 1 || day > 7 || !list) return res.status(400).json({ message: "Unknown day" });
    if (list.length < 1 || list.length > 15) return res.status(400).json({ message: "A day needs 1 to 15 exercises" });

    const row = await db.query("SELECT focus FROM workouts WHERE user_id=$1 AND day=$2", [req.userId, day]);
    if (row.rows.length === 0) return res.status(404).json({ message: "No such day in your plan" });

    const items = [];
    const names = [];
    for (const e of list) {
      const name = clean(e.name, 60);
      const sets = Math.round(Number(e.sets));
      const reps = Math.round(Number(e.reps));
      if (!name || !(sets >= 1 && sets <= 10) || !(reps >= 1 && reps <= 100)) {
        return res.status(400).json({ message: "Each exercise needs a name, 1-10 sets and 1-100 reps" });
      }
      const note = clean(e.note, 90) || "Your own exercise";
      const muscle = clean(e.muscle, 30) || "Full body";
      const kcal = Math.round(Number(e.kcal)) > 0 ? Math.round(Number(e.kcal)) : sets * 8;
      const memo = clean(e.userNote, 120);
      items.push(`${name} (${sets}x${reps} — ${note} — ~${kcal} kcal — ${muscle}${memo ? ` — ${memo}` : ""})`);
      names.push(name);
    }

    await db.query("UPDATE workouts SET exercises=$1 WHERE user_id=$2 AND day=$3", [items.join(" "), req.userId, day]);

    // Re-number today's ticks by exercise name
    const today = todayIST();
    const ticks = await db.query(
      "SELECT exercisename, isdone FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date",
      [req.userId, day, today]
    );
    await db.query("DELETE FROM workoutdone WHERE user_id=$1 AND day=$2 AND done_on=$3::date", [req.userId, day, today]);
    for (const t of ticks.rows) {
      const at = names.indexOf(t.exercisename);
      if (at === -1) continue;
      await db.query(
        "INSERT INTO workoutdone (user_id, day, exercise, isdone, exercisename, done_on) VALUES ($1,$2,$3,$4,$5,$6::date)",
        [req.userId, day, at, t.isdone, t.exercisename, today]
      );
    }

    await db.query("DELETE FROM plan_reviews WHERE user_id=$1", [req.userId]); // the old review no longer matches
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, "Could not save this day");
  }
};

export const getReview = async (req, res) => {
  try {
    const r = await db.query("SELECT review, stats, created_at FROM plan_reviews WHERE user_id=$1", [req.userId]);
    if (r.rows.length === 0) return res.json({ review: null });
    res.json({ review: r.rows[0].review, stats: r.rows[0].stats, at: r.rows[0].created_at });
  } catch (err) {
    fail(res, err);
  }
};

export const createReview = async (req, res) => {
  try {
    const built = await buildReview(req.userId);
    if (built.error) return res.status(404).json({ message: "Make a workout plan first" });
    await db.query(
      `INSERT INTO plan_reviews (user_id, review, stats) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET review=EXCLUDED.review, stats=EXCLUDED.stats, created_at=NOW()`,
      [req.userId, JSON.stringify(built.review), JSON.stringify(built.stats)]
    );
    res.json({ review: built.review, stats: built.stats, at: new Date().toISOString() });
  } catch (err) {
    fail(res, err, "Could not review your plan");
  }
};
