import { isRest } from "./reviewengine.js";
import { slotFor, estMinutes, line, overloadHints, WEEKDAYS, dayNum, iso, DAY_MS } from "./coachcontext.js";

/* Intent-based retrieval: from the question, decide which slices of the person's data the AI needs,
   and write only those. Plain keyword rules, so deciding costs no AI tokens.
   The memory (coachmemory.js) always goes along; this adds the detail on top. */

const RULES = {
  workout: /workout|exercise|session|train|gym|lift|minutes?|\bmins?\b|shorten|short|quick|replace|travel|trip|hotel|equipment|today|tomorrow|sets?\b|reps?\b|\bday\s*\d|warm.?up|form|technique/,
  plan: /\bplan\b|week|split|schedule|balance|routine|program/,
  sets: /heavier|weights?\b|overload|progress|strength|\bpr\b|plateau|logged|increase|stronger|add (weight|load)|ready to|lift more|kg/,
  diet: /meal|eat|food|lunch|breakfast|dinner|snack|diet|calor|protein|carb|fat\b|macro|recipe|vegetarian|vegan|allerg|hungry|cook/,
  review: /review|warning|score|issue|grade|flag|why (is|does|did)|explain|weakness|imbalance/,
  history: /miss|skip|behind|streak|consisten|goal|reschedul|move|catch up|lazy|busy|fell off|last week|this week|adheren/,
  body: /weight loss|lose weight|gain weight|body ?weight|body fat|measure|waist|scale|weigh|trend|fat loss|bulk|lean/,
};
/* Words in exercise names that say nothing about WHICH exercise it is. */
const GENERIC = new Set(["dumbbell", "barbell", "banded", "kettlebell", "single", "standing", "seated", "incline", "decline", "reverse", "lateral", "press", "alternating", "weighted", "assisted", "machine", "cable", "bodyweight", "workout", "exercise"]);
const ACTION_WORDS =/swap|replace|change|shorten|move|reschedul|travel|substitute|instead|update|cut (it|my)|make (it|my)|only have|no time|short on time|not enough time/;
const SHORT_FOLLOWUP = /^(yes|yeah|yep|ok|okay|sure|do it|go ahead|please|sounds good|apply|why|how come|what about|and)\b/;

/* `prev` is the person's previous message, so a bare "yes" or "why?" keeps the topic. */
export function detectIntents(input, prev = "") {
  const text = String(input).toLowerCase();
  const words = text.split(/\s+/).length;
  const followUp = words <= 4 || (SHORT_FOLLOWUP.test(text) && words <= 6);
  const before = String(prev).toLowerCase();
  const basis = followUp && before ? `${text} ${before}` : text;
  const intents = new Set(Object.entries(RULES).filter(([, re]) => re.test(basis)).map(([k]) => k));
  if (intents.has("history")) intents.add("workout"); // a missed day needs the plan around it
  if (intents.has("review") && !/week|split|schedule|balance|whole plan|full plan/.test(basis)) intents.delete("plan");
  const wantsAction = ACTION_WORDS.test(text) || (followUp && ACTION_WORDS.test(before));
  return { intents, wantsAction, text: basis };
}

/* Which optional database slices to load for these intents. */
export function slicesFor({ intents }) {
  const s = [];
  if (intents.has("history")) s.push("history");
  if (intents.has("sets")) s.push("sets");
  if (intents.has("body")) s.push("metrics");
  if (intents.has("review")) s.push("review");
  return s;
}

const dayBlock = (d) =>
  isRest(d.focus, d.exercises) ? `Day ${d.day}: ${d.focus || "Rest"} (rest)` : `Day ${d.day}: ${d.focus}, ~${estMinutes(d.exercises)} min: ${d.exercises.map(line).join("; ")}`;

/* Plan days the question points at: "day 2", "Friday", "tomorrow", an exercise it names, else today's. */
function daysMentioned(data, text) {
  const { plan, today } = data;
  const picked = new Set();
  const dow = (iso0) => (new Date(dayNum(iso0) * DAY_MS).getUTCDay() + 6) % 7;
  const bySlot = (i) => plan[((i % plan.length) + plan.length) % plan.length];

  for (const m of text.matchAll(/\bday\s*(\d)/g)) {
    const d = plan.find((x) => x.day === Number(m[1]));
    if (d) picked.add(d);
  }
  WEEKDAYS.forEach((w, i) => new RegExp(`\\b${w.slice(0, 3).toLowerCase()}(${w.slice(3).toLowerCase()})?\\b`).test(text) && plan.length && picked.add(bySlot(i)));
  if (/tomorrow/.test(text) && plan.length) picked.add(bySlot(dow(today) + 1));
  if (/yesterday/.test(text) && plan.length) picked.add(bySlot(dow(today) - 1));

  // a day's focus ("upper body push") or an exercise named in the question brings in that day
  const has = (w) => new RegExp(`\\b${w}`).test(text);
  for (const d of plan) {
    const focus = String(d.focus || "").toLowerCase();
    if (focus.length > 4 && focus !== "rest" && (text.includes(focus) || focus.split(/\s+/).filter((w) => w.length > 2).every(has))) picked.add(d);
    for (const e of d.exercises) {
      const name = e.name.toLowerCase();
      const words = name.split(/\s+/).filter((w) => w.length >= 3);
      const hit = words.filter(has);
      if (text.includes(name) || hit.some((w) => w.length >= 5 && !GENERIC.has(w))) picked.add(d);
    }
  }
  const t = slotFor(plan, today);
  if (t && (picked.size === 0 || /today|now|tonight/.test(text))) picked.add(t);
  return [...picked].sort((a, b) => a.day - b.day);
}

/* Returns the extra text for this question. Always starts with a one-line "today". */
export function retrieve(data, { intents, text }) {
  const out = [];
  const today = slotFor(data.plan, data.today);
  const dow = (new Date(dayNum(data.today) * DAY_MS).getUTCDay() + 6) % 7;
  const ticked = today ? [...new Set(data.todayTicks.filter((t) => Number(t.day) === today.day).map((t) => t.exercisename))] : [];
  out.push(
    `TODAY: ${WEEKDAYS[dow]} ${data.today}. ` +
      (today ? `Plan day ${today.day}, ${isRest(today.focus, today.exercises) ? "rest day" : `${today.focus}${ticked.length ? `, done so far: ${ticked.join(", ")}` : ""}`}.` : "No workout plan.")
  );

  const wantsPlan = intents.has("plan");
  if (intents.has("workout") || wantsPlan) {
    if (wantsPlan) out.push("FULL PLAN:\n" + data.plan.map(dayBlock).join("\n"));
    else {
      const days = daysMentioned(data, text);
      if (days.length) out.push("WORKOUT DETAIL:\n" + days.map(dayBlock).join("\n"));
    }
  }

  if (intents.has("history") && data.plan.length) {
    const goal = data.goal ?? (Number(data.profile?.frequency) >= 1 ? Number(data.profile.frequency) : 4);
    const missed = [];
    for (let i = 0; i < data.t - data.weekStart; i++) {
      const d = data.plan[i % data.plan.length];
      if (!isRest(d.focus, d.exercises) && !data.doneDates.has(iso(data.weekStart + i))) missed.push(`${WEEKDAYS[i]} (day ${d.day}, ${d.focus})`);
    }
    const weekDone = [...data.doneDates].filter((d) => dayNum(d) >= data.weekStart).length;
    out.push(`THIS WEEK: goal ${goal} sessions, done ${weekDone}. Missed: ${missed.length ? missed.join("; ") : "none"}. Trained on: ${[...data.doneDates].sort().join(", ") || "none"}.`);
  }

  if (intents.has("sets") && data.sets.length) {
    const sessions = {};
    for (const r of data.sets) {
      const list = (sessions[r.exercise] ||= []);
      let s = list.find((x) => x.on === r.on);
      if (!s) list.push((s = { on: r.on, sets: [] }));
      s.sets.push({ reps: r.reps, weight: r.weight });
    }
    const named = Object.keys(sessions).filter((n) => n.toLowerCase().split(/\s+/).some((w) => w.length >= 4 && text.includes(w)));
    const use = named.length ? Object.fromEntries(named.map((n) => [n, sessions[n]])) : sessions;
    out.push("OVERLOAD STATUS:\n" + overloadHints(use, data.plan).slice(0, 8).join("\n"));
  } else if (intents.has("sets")) out.push("OVERLOAD STATUS: no sets logged yet.");

  if (intents.has("diet")) {
    const names = WEEKDAYS.filter((w) => new RegExp(`\\b${w.slice(0, 3).toLowerCase()}(${w.slice(3).toLowerCase()})?\\b`).test(text));
    const rows = /week|all|plan/.test(text) && !names.length ? data.diet : data.diet.filter((d) => (names.length ? names.includes(d.dayname) : d.dayname === WEEKDAYS[dow]));
    const use = rows.length ? rows : data.diet.slice(0, 1);
    out.push(
      "MEALS:\n" +
        (use.length
          ? use.map((d) => `${d.dayname} (${d.totalcalories}): breakfast ${d.breakfast}; snack1 ${d.snack1}; lunch ${d.lunch}; snack2 ${d.snack2}; dinner ${d.dinner}`).join("\n")
          : "No meal plan yet.")
    );
  }

  if (intents.has("review") && data.review) {
    out.push("REVIEW DETAIL:\n" + (data.review.issues || []).map((i) => `- [${i.severity}] ${i.title}: ${i.detail}${i.fix ? ` Fix: ${i.fix}` : ""}`).join("\n"));
  } else if (intents.has("review")) out.push("REVIEW DETAIL: no review has been run yet.");

  if (intents.has("body") && data.metrics.length) {
    out.push("BODY LOG (newest first): " + data.metrics.map((m) => `${m.on} ${m.weight ?? "?"}kg${m.waist ? ` waist ${m.waist}` : ""}`).join("; "));
  }
  return out.join("\n\n");
}
