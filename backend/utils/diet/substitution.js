/* The substitution engine: "change this meal". The database and the rules decide what is allowed,
   this file only ranks what is left. The AI may explain the result in friendlier words afterwards.

   Order: 1 remove allergens, 2 remove foods the diet excludes, 3 remove foods needing equipment the person
   lacks, 4 remove unaffordable options, 5 prefer foods they have right now, 6 rank by nutritional
   similarity, 7 hand back the best three. Steps 1 to 4 live in filters.js. */

import { DIET_RANK, rejection, normName } from "./filters.js";
import { costOf } from "./pricing.js";
import { label, nutrition, clamp, stepOf } from "./units.js";

export const SWAP_REASONS = ["not_available", "too_expensive", "dislike", "cannot_cook", "already_ate", "allergen", "vegetarian"];

/* What can sensibly sit in a meal slot. Pricier or prepared proteins (paneer, chicken, whey, soya) are
   deliberately absent: they only ever appear as optional upgrades, never worked into the day. */
export const SLOT_CATEGORIES = {
  breakfast: ["breakfast", "egg", "dairy", "fruit", "drink", "snack", "mixed"],
  lunch: ["staple", "curry", "veg", "mixed", "egg", "dairy", "drink", "breakfast"],
  snack: ["snack", "fruit", "dairy", "egg", "drink"],
  dinner: ["staple", "curry", "veg", "mixed", "egg", "dairy", "breakfast"],
};

const MAX_QTY = { piece: 4, katori: 2, plate: 1.5, glass: 2, handful: 2, tbsp: 2, slice: 3 };
export const maxQty = (food) => (food.name === "Idli" ? 5 : (MAX_QTY[food.serving_name] ?? 3));

/* How far a food (at a quantity) is from what a meal needed. Lower is closer. */
export function distance(food, qty, target) {
  const n = nutrition(food, qty);
  const p = Math.abs(n.protein - (target.protein ?? 0)) / Math.max(target.protein ?? 0, 5);
  const k = Math.abs(n.kcal - (target.kcal ?? 0)) / Math.max(target.kcal ?? 0, 50);
  return 0.6 * p + 0.4 * k;
}

/* The half-serving step that lands closest to the target. */
export function bestQty(food, target) {
  const step = stepOf(food);
  let best = step;
  let bestD = Infinity;
  for (let q = step; q <= maxQty(food) + 1e-9; q += step) {
    const d = distance(food, q, target);
    if (d < bestD - 1e-9) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

/* The person's reason changes the rules for this one swap. Nothing here is saved. */
export function applySwapReason(prefs, opts, reason, original) {
  const next = { ...prefs, allergies: new Set(prefs.allergies), cooking: new Set(prefs.cooking) };
  const o = { ...opts, excludeIds: new Set(opts.excludeIds ?? []) };
  if (original) o.excludeIds.add(original.food.id);
  switch (reason) {
    case "too_expensive":
      if (o.maxCost == null && original) o.maxCost = Math.max(costOf(original.food, original.qty, o.prices)[1] * 0.8, 5);
      break;
    case "cannot_cook":
      next.cooking = new Set();
      break;
    case "allergen":
      for (const a of original?.food.common_allergens ?? []) next.allergies.add(a);
      break;
    case "vegetarian":
      if (DIET_RANK[next.dietType] > DIET_RANK.vegetarian) next.dietType = "vegetarian";
      break;
    default:
      break;
  }
  return { prefs: next, opts: o };
}

const item = (food, qty, extra) => {
  const n = nutrition(food, qty);
  return { foodId: food.id, name: food.name, qty, label: label(food, qty), kcal: n.kcal, protein: n.protein, ...extra };
};

/* Three replacements for one food or meal: the cheapest, one the person can get hold of today, and the
   closest nutritional match.

   args.original   { food, qty } being replaced, or null
   args.target     { kcal, protein } the replacement should roughly deliver (defaults to the original's)
   args.slot       breakfast | lunch | snack | dinner
   args.have       Set of normalised names the person has right now
   args.messIds    Set of food ids on today's hostel menu (free when included in fees)
   args.includedIds  subset of messIds that cost nothing extra */
export function swapAlternatives({ original = null, target, slot, foods, prefs, reason, have = new Set(), messIds = new Set(), includedIds = new Set(), prices = {}, maxCost = null, excludeIds = new Set() }) {
  const goal = target ?? (original ? { kcal: nutrition(original.food, original.qty).kcal, protein: nutrition(original.food, original.qty).protein } : { kcal: 200, protein: 10 });
  const { prefs: rules, opts } = applySwapReason(prefs, { excludeIds, maxCost, prices }, reason, original);
  const cats = SLOT_CATEGORIES[slot] ?? null;

  const owned = (f) => have.has(normName(f.name));
  const onMenu = (f) => messIds.has(f.id);

  const candidates = [];
  for (const f of foods) {
    if (cats && !cats.includes(f.category)) continue;
    const haveIt = owned(f) || onMenu(f);
    if (rejection(f, rules, { ...opts, haveIt })) continue;
    let qty = bestQty(f, goal);
    const free = owned(f) || includedIds.has(f.id);
    let cost = free ? [0, 0] : costOf(f, qty, prices);
    // too dear at the ideal portion? try a smaller one before giving the food up: the day only needs to stay roughly balanced
    while (opts.maxCost != null && cost[1] > opts.maxCost && qty > stepOf(f)) {
      qty -= stepOf(f);
      cost = costOf(f, qty, prices);
    }
    if (opts.maxCost != null && cost[1] > opts.maxCost) continue;
    const sameCat = original && f.category === original.food.category ? -0.1 : 0;
    const score = distance(f, qty, goal) + sameCat + (owned(f) ? -0.25 : 0) + (onMenu(f) ? -0.15 : 0);
    candidates.push({ f, qty, cost, score, free, haveIt });
  }
  if (!candidates.length) return { original: original ? label(original.food, original.qty) : null, alternatives: [] };

  const used = new Set();
  const take = (list) => {
    const pick = list.find((c) => !used.has(c.f.id)) ?? null;
    if (pick) used.add(pick.f.id);
    return pick;
  };
  const byScore = [...candidates].sort((a, b) => a.score - b.score || a.cost[1] - b.cost[1]);
  const sane = byScore.filter((c) => c.score <= 1.1);

  const best = take(byScore);
  // something they already have or the mess serves comes first; otherwise an easy, no-cooking food
  const available = take(byScore.filter((c) => c.haveIt)) ?? take(byScore.filter((c) => c.f.mess_item || (c.f.hostel_friendly && !c.f.requires_cooking)));
  const cheapest = take([...(sane.length ? sane : byScore)].sort((a, b) => a.cost[1] - b.cost[1] || a.score - b.score));

  const why = {
    cheapest: (c) => (c.free ? "Costs you nothing extra" : `Lowest cost that still fits${c.f.requires_cooking ? "" : ", no cooking needed"}`),
    available: (c) => (owned(c.f) ? "You already have this" : onMenu(c.f) ? "On your mess menu today" : c.f.requires_cooking ? "Easy to find near you" : "Easy to find, no cooking needed"),
    best_match: (c) => (nutrition(c.f, c.qty).protein >= (goal.protein ?? 0) * 0.9 ? "Closest to the protein of the original" : "Closest overall match to the original"),
  };
  const out = [];
  for (const [role, c] of [["cheapest", cheapest], ["available", available], ["best_match", best]]) {
    if (!c) continue;
    out.push({ role, ...item(c.f, c.qty, { cost: c.cost, included: c.free, from: owned(c.f) ? "have" : c.free ? "mess" : "buy", estimate: !c.free && !prices[c.f.id], reason: why[role](c) }) });
  }
  return { original: original ? label(original.food, original.qty) : null, alternatives: out };
}
