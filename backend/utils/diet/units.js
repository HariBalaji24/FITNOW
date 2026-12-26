/* Indian serving units. People say "3 chapatis" and "1 katori dal", not "120 g". Every food in the
   catalogue has ONE serving (a piece, a katori, a glass, a plate...) with its grams and nutrition, and a
   quantity is just how many of that serving. Grams are accepted too, for anyone who wants precision. */

const FRACTIONS = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
const round1 = (n) => Math.round(n * 10) / 10;

export const snap = (q, step = 0.5) => Math.round(q / step) * step;
/* Whole things (eggs, idlis, slices) go up one at a time; spoonfuls and bowls in halves. */
export const stepOf = (food) => (["piece", "slice"].includes(food.serving_name ?? food.servingName) ? 1 : 0.5);
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* 1.5 becomes "1½", 0.5 becomes "½". */
export function fmtQty(q) {
  const whole = Math.floor(q + 1e-9);
  const frac = round1(q - whole) === 0 ? 0 : Math.round((q - whole) * 100) / 100;
  if (!frac) return String(whole);
  const sym = FRACTIONS[frac];
  if (!sym) return String(round1(q));
  return whole ? `${whole}${sym}` : sym;
}

/* "3 chapatis", "1 katori dal", "½ plate poha", "2 glasses milk" */
export function label(food, qty) {
  const q = fmtQty(qty);
  const name = food.name.toLowerCase();
  if (food.serving_name === "piece") return `${q} ${name}${qty > 1 ? "s" : ""}`.replace("breads", "bread").replace("dates s", "dates");
  if (food.serving_name === "glass") return `${q} ${qty > 1 ? "glasses" : "glass"} ${name}`;
  if (food.serving_name === "slice") return `${q} ${qty > 1 ? "slices" : "slice"} ${name}`;
  if (food.serving_name === "plate") {
    if (qty === 0.5) return `half plate ${name}`;
    if (qty === 1) return `1 plate ${name}`;
    return `${q} plates ${name}`;
  }
  const unit = qty > 1 && food.serving_name !== "tbsp" ? `${food.serving_name}s` : food.serving_name;
  return `${q} ${unit} ${name}`;
}

/* A quantity a person typed, in any of the units we support, as a number of servings. */
export function toServings(food, { qty = 1, unit = "serving" } = {}) {
  const n = Number(qty);
  if (!(n > 0)) return 0;
  if (unit === "g" || unit === "gram" || unit === "grams") return n / food.serving_grams;
  if (unit === "half" || unit === "half_plate") return 0.5 * n;
  if (unit === "full" || unit === "full_plate") return n;
  return n;
}

export function nutrition(food, qty) {
  return {
    kcal: Math.round(food.calories * qty),
    protein: round1(food.protein * qty),
    carbs: round1(food.carbohydrates * qty),
    fat: round1(food.fat * qty),
  };
}
