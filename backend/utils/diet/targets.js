/* A daily calorie and protein target from the profile (Mifflin-St Jeor, an activity factor, a small goal
   adjustment). These are planning estimates for a healthy adult, not medical advice. */

const ACTIVITY = { "mostly sitting": 1.2, "lightly active": 1.375, "on my feet": 1.55, "physical job": 1.725 };

const GOALS = [
  [/fat loss|lose/i, { kcal: -400, protein: 1.6 }],
  [/muscle gain|gain/i, { kcal: 300, protein: 1.8 }],
  [/recomposition/i, { kcal: -100, protein: 1.8 }],
  [/strength|sports/i, { kcal: 100, protein: 1.5 }],
];

const FALLBACK = { kcal: 2000, protein: 60, estimated: true };

export function dailyTargets(p = {}) {
  const weight = Number(p.weight);
  const height = Number(p.height);
  const age = Number(p.age);
  if (!(weight > 25 && weight < 250 && height > 120 && height < 230 && age > 10 && age < 100)) return FALLBACK;

  const sex = /^m/i.test(p.gender || "") ? 5 : /^f/i.test(p.gender || "") ? -161 : -78;
  const bmr = 10 * weight + 6.25 * height - 5 * age + sex;
  const factor = ACTIVITY[String(p.activity || "").toLowerCase()] ?? 1.375;
  const goal = GOALS.find(([re]) => re.test(p.goal || ""))?.[1] ?? { kcal: 0, protein: 1.2 };

  const kcal = Math.min(3500, Math.max(1400, Math.round((bmr * factor + goal.kcal) / 50) * 50));
  const protein = Math.round((weight * Math.min(goal.protein, 2)) / 5) * 5;
  return { kcal, protein, estimated: false };
}
