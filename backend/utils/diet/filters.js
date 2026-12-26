/* The rules. These decide what a person is ever allowed to be shown, in the same order every time.
   The AI can suggest and explain, but nothing it suggests reaches the screen unless it passes here. */

import { priceRange } from "./pricing.js";

export const DIET_RANK = { vegan: 0, vegetarian: 1, eggetarian: 2, non_vegetarian: 3 };

/* What a person types for an allergy, mapped to the tokens the catalogue uses. */
const ALLERGY_WORDS = {
  peanut: ["peanut"], peanuts: ["peanut"], groundnut: ["peanut"], groundnuts: ["peanut"],
  nut: ["peanut", "tree_nut"], nuts: ["peanut", "tree_nut"],
  "tree nut": ["tree_nut"], "tree nuts": ["tree_nut"], almond: ["tree_nut"], almonds: ["tree_nut"], cashew: ["tree_nut"], cashews: ["tree_nut"],
  dairy: ["dairy"], milk: ["dairy"], lactose: ["dairy"], curd: ["dairy"], paneer: ["dairy"],
  egg: ["egg"], eggs: ["egg"],
  gluten: ["gluten"], wheat: ["gluten"], maida: ["gluten"],
  soy: ["soy"], soya: ["soy"], soybean: ["soy"],
  fish: ["fish"], seafood: ["fish", "shellfish"], shellfish: ["shellfish"], prawn: ["shellfish"], prawns: ["shellfish"],
  sesame: ["sesame"], til: ["sesame"],
};

const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

export function allergenTokens(allergies = []) {
  const out = new Set();
  for (const raw of allergies) {
    // "peanuts, shellfish" or "peanuts and dairy" may arrive as one entry
    for (const piece of String(raw || "").toLowerCase().split(/,|;|\/|\band\b/)) {
      const a = clean(piece);
      if (!a || a === "none" || a === "no") continue;
      // a known phrase ("tree nut") first, then each word, so an unfamiliar phrase still errs on the safe side
      const hit = ALLERGY_WORDS[a] ?? a.split(" ").flatMap((w) => ALLERGY_WORDS[w] ?? []);
      hit.forEach((t) => out.add(t));
    }
  }
  return out;
}

/* What the person can cook with. "kitchen" means everything; nothing listed means nothing. */
export function normalizeAccess(access = []) {
  const list = (Array.isArray(access) ? access : [access]).map(clean).filter((a) => a && a !== "none" && a !== "no cooking access");
  return new Set(list.map((a) => (a.includes("kitchen") ? "kitchen" : a.includes("induction") ? "induction" : a.includes("microwave") ? "microwave" : a.includes("kettle") ? "kettle" : a)));
}

export function equipmentOk(food, access) {
  if (!food.requires_cooking) return true;
  if (access.has("kitchen")) return true;
  const need = food.required_equipment ?? [];
  return need.length === 0 ? true : need.some((e) => access.has(e));
}

export const normName = clean;

/* Does a disliked word ("oats", "curd rice") point at this food? */
export function matchesName(food, word) {
  const w = clean(word);
  if (w.length < 3) return false;
  const n = clean(food.name);
  return n === w || n.includes(w) || (w.length > 3 && w.includes(n));
}

export function normalizePrefs(p = {}) {
  return {
    dietType: DIET_RANK[p.dietType ?? p.diet_type] !== undefined ? (p.dietType ?? p.diet_type) : "non_vegetarian",
    allergies: allergenTokens(p.allergies),
    dislikes: (p.dislikes ?? p.disliked_foods ?? []).map(clean).filter(Boolean),
    cooking: normalizeAccess(p.cookingAccess ?? p.cooking_access),
    fridge: !!(p.refrigerator ?? p.refrigerator_available),
    region: p.region ?? p.preferred_region ?? null,
  };
}

/* The first rule a food breaks, or null when it is allowed. `opts` can relax cooking, fridge and cost
   for food the person already has in front of them (a mess meal, something in their room). */
export function rejection(food, prefs, opts = {}) {
  if (opts.excludeIds?.has(food.id)) return "excluded";
  for (const a of food.common_allergens ?? []) if (prefs.allergies.has(a)) return "allergen";
  if ((DIET_RANK[food.diet_type] ?? 3) > DIET_RANK[prefs.dietType]) return "diet";
  if (prefs.dislikes.some((d) => matchesName(food, d))) return "disliked";
  if (!opts.haveIt) {
    if (!equipmentOk(food, prefs.cooking)) return "equipment";
    if (food.requires_refrigeration && !prefs.fridge) return "refrigeration";
    if (opts.maxCost != null && priceRange(food, opts.prices)[1] > opts.maxCost) return "budget";
  }
  return null;
}

/* Steps 1 to 4 of the substitution logic: allergens, diet, equipment, budget. Ranking comes after. */
export function filterFoods(foods, prefs, opts = {}) {
  const allowed = [];
  const rejected = [];
  for (const f of foods) {
    const why = rejection(f, prefs, opts);
    (why ? rejected : allowed).push(why ? { food: f, reason: why } : f);
  }
  return { allowed, rejected };
}
