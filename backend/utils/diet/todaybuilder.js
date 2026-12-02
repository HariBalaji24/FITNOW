/* Builds today's meals the way a student really eats: the hostel or canteen food is the BASE, and only
   small, cheap additions are put on top to close the protein gap. Nothing here calls the AI. Every food
   comes from the catalogue and has passed the rules in filters.js, so the plan is always safe, affordable
   and possible with the equipment the person has. */

import { rejection, normName, matchesName } from "./filters.js";
import { costOf, addCost } from "./pricing.js";
import { label, nutrition, snap, clamp, stepOf } from "./units.js";
import { maxQty, SLOT_CATEGORIES } from "./substitution.js";

export const SLOTS = ["breakfast", "lunch", "snack", "dinner"];
export const SLOT_SHARE = { breakfast: 0.25, lunch: 0.32, snack: 0.1, dinner: 0.33 };

/* Anything priced at or above this per serving is an upgrade, never something the day depends on. */
const UPGRADE_PRICE = 30;

const sum = (items, key) => items.reduce((s, i) => s + i[key], 0);
const r1 = (n) => Math.round(n * 10) / 10;

export const makeItem = (food, qty, extra) => {
  const n = nutrition(food, qty);
  return { foodId: food.id, name: food.name, category: food.category, servingName: food.serving_name, qty, label: label(food, qty), kcal: n.kcal, protein: n.protein, included: false, type: "purchased", cost: [0, 0], ...extra };
};

/* How much of a food a mess or canteen plate usually holds. */
function defaultQty(food, slot) {
  if (food.name === "Idli") return 3;
  if (food.name === "Dosa") return 2;
  if (food.name === "Chapati") return slot === "dinner" ? 3 : 2;
  if (food.name === "Rice") return 1.5;
  if (food.serving_name === "piece" || food.serving_name === "slice") return 2;
  return 1;
}

const slotTotals = (items) => ({
  kcal: Math.round(sum(items, "kcal")),
  protein: r1(sum(items, "protein")),
  cost: items.reduce((c, i) => addCost(c, i.included ? [0, 0] : i.cost), [0, 0]),
});

/* ── Additions: small, cheap, no-cooking foods that close a gap ───────────────────────────────────── */

/* gap { protein, kcal } still missing. Returns { cheap, upgrades }.
   cheap     fits the money left, and is a normal everyday food
   upgrades  nicer or dearer (paneer, chicken, whey): shown as optional and never counted toward the target */
export function affordableAdditions({ gap, foods, prefs, budgetLeft = Infinity, prices = {}, have = new Set(), slot = null, exclude = new Set(), limit = 4 }) {
  const cats = slot ? SLOT_CATEGORIES[slot] : null;
  const wantProtein = gap.protein > 3;
  const cheap = [];
  const upgrades = [];

  for (const f of foods) {
    if (cats && !cats.includes(f.category)) continue;
    if (exclude.has(f.id)) continue;
    const owned = have.has(normName(f.name));
    if (rejection(f, prefs, { haveIt: owned })) continue;
    if (wantProtein ? f.protein < 3 : f.calories < 60) continue;

    const per = wantProtein ? f.protein : f.calories;
    const need = wantProtein ? gap.protein : gap.kcal;
    const step = stepOf(f);
    let qty = clamp(snap(need / per, step), step, Math.min(maxQty(f), 3));
    // an everyday food that is only too big for the money left just gets a smaller portion
    const pricey = f.estimated_max_price >= UPGRADE_PRICE && !prices[f.id];
    while (!owned && !pricey && qty > step && costOf(f, qty, prices)[1] > budgetLeft) qty -= step;
    const cost = owned ? [0, 0] : costOf(f, qty, prices);
    const n = nutrition(f, qty);
    const value = (wantProtein ? n.protein : n.kcal) / Math.max(cost[1], 1);
    const priced = !owned && !prices[f.id];
    const entry = { ...makeItem(f, qty, { cost, estimate: priced, priceIsYours: !!prices[f.id] }), value, perServingMax: f.estimated_max_price };

    const isUpgrade = !owned && (cost[1] > budgetLeft || pricey);
    (isUpgrade ? upgrades : cheap).push({ ...entry, type: isUpgrade ? "optional_upgrade" : "cheap_addition" });
  }

  cheap.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  upgrades.sort((a, b) => b.protein - a.protein || a.name.localeCompare(b.name));
  return { cheap: cheap.slice(0, limit), upgrades: upgrades.slice(0, 2) };
}

/* ── A meal from the catalogue, for a slot with no hostel food (cooking at home, restaurants, no menu entered) ── */

function compose(slot, target, ctx) {
  const { foods, prefs, prices, budgetLeft } = ctx;
  const cats = SLOT_CATEGORIES[slot];
  const pool = foods.filter((f) => cats.includes(f.category) && !rejection(f, prefs, { prices, maxCost: Number.isFinite(budgetLeft) ? Math.max(budgetLeft, 8) : undefined }));
  const key = (f) => {
    const region = f.region === "pan_indian" || !prefs.region || f.region === prefs.region ? 0 : 0.5;
    return region - (f.protein * 2 + f.calories / 50) / Math.max(f.estimated_max_price, 1);
  };
  const pick = (cs, filter = () => true) => pool.filter((f) => cs.includes(f.category) && filter(f)).sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name))[0] ?? null;
  const fill = (food, kcal, lo = 0.5) => (food ? clamp(snap(kcal / food.calories, stepOf(food)), Math.max(lo, stepOf(food)), maxQty(food)) : 0);
  const items = [];
  const add = (food, qty) => food && items.push(makeItem(food, qty, { cost: costOf(food, qty, prices), source: "composed" }));

  if (slot === "snack") {
    const fruit = pick(["fruit"]);
    const dry = pick(["snack", "dairy"], (f) => f.protein >= 3);
    add(dry, fill(dry, target.kcal * 0.6, 0.5));
    add(fruit, 1);
  } else if (slot === "breakfast") {
    const main = pick(["breakfast", "mixed"], (f) => f.hostel_friendly || prefs.cooking.size > 0 || !f.requires_cooking) ?? pick(["breakfast", "mixed"]);
    const side = pick(["egg", "dairy"]);
    add(main, fill(main, target.kcal * 0.65, 1));
    add(side, side ? clamp(snap((target.protein - sum(items, "protein")) / Math.max(side.protein, 1), stepOf(side)), stepOf(side), 2) : 0);
  } else {
    // a roti or rice, a dal or curry, a vegetable: north India leans to roti, the south and the rest to rice
    const rice = pool.find((f) => f.name === "Rice");
    const roti = pool.find((f) => f.name === "Chapati");
    const staple = (prefs.region === "north" || slot === "dinner") && roti ? roti : (rice ?? roti);
    const curry = pick(["curry"], (f) => f.diet_type !== "non_vegetarian" || prefs.dietType === "non_vegetarian");
    const veg = pick(["veg"]);
    if (curry) add(curry, 1);
    if (veg) add(veg, 1);
    if (staple) add(staple, fill(staple, target.kcal - sum(items, "kcal"), 1));
    items.sort((a, b) => (a.category === "staple" ? -1 : b.category === "staple" ? 1 : 0));
  }
  return items;
}

/* Shrinks the dearest item, half a serving at a time, until the meal fits. Never goes below one serving
   (half for small things like a handful), so a meal can end up slightly over rather than empty. */
function trimToBudget(items, budget) {
  const cost = () => items.reduce((c, i) => c + i.cost[1], 0);
  while (cost() > budget) {
    const shrinkable = items.filter((i) => i.qty > (["staple", "curry", "veg"].includes(i.category) ? 1 : stepOf(i)));
    if (!shrinkable.length) break;
    const i = shrinkable.sort((a, b) => b.cost[1] - a.cost[1])[0];
    const step = stepOf(i);
    const k = (i.qty - step) / i.qty;
    i.cost = [Math.round(i.cost[0] * k), Math.round(i.cost[1] * k)];
    i.kcal = Math.round(i.kcal * k);
    i.protein = r1(i.protein * k);
    i.qty -= step;
    i.label = label({ name: i.name, serving_name: i.servingName }, i.qty);
  }
  return items;
}

/* ── Today ────────────────────────────────────────────────────────────────────────────────────────── */

/* args.targets    { kcal, protein } for the day
   args.menu       today's hostel rows: [{ meal_type, food, included_in_fees, availability }]
   args.budgetCap  most the person wants to spend today on top of free food (Infinity when unset)  */
export function buildToday({ targets, prefs, foods, menu = [], prices = {}, budgetCap = Infinity, have = new Set() }) {
  const dropped = [];
  const meals = SLOTS.map((slot) => {
    const rows = menu.filter((m) => m.meal_type === slot && m.availability !== "unavailable");
    const items = [];
    for (const m of rows) {
      const why = rejection(m.food, prefs, { haveIt: true });
      if (why) {
        dropped.push({ slot, name: m.food.name, reason: why });
        continue;
      }
      const qty = defaultQty(m.food, slot);
      items.push(makeItem(m.food, qty, { included: !!m.included_in_fees, type: m.included_in_fees ? "included" : "purchased", cost: m.included_in_fees ? [0, 0] : costOf(m.food, qty, prices), source: "menu", priceIsYours: !!prices[m.food.id] }));
    }
    return { slot, items, fromMenu: items.length > 0 };
  });

  const spentSoFar = () => meals.reduce((c, m) => addCost(c, slotTotals(m.items).cost), [0, 0])[1];

  // Slots with no hostel food are composed from the catalogue, cheapest sensible choices first. Each gets
  // its share of what is left, and portions are trimmed (never below one serving) if the meal costs more.
  const open = meals.filter((m) => !m.fromMenu);
  for (const [n, m] of open.entries()) {
    const share = { kcal: targets.kcal * SLOT_SHARE[m.slot], protein: targets.protein * SLOT_SHARE[m.slot] };
    const left = open.slice(n).reduce((s, x) => s + SLOT_SHARE[x.slot], 0);
    const slotBudget = Number.isFinite(budgetCap) ? Math.max(0, budgetCap - spentSoFar()) * (SLOT_SHARE[m.slot] / left) : Infinity;
    m.items = trimToBudget(compose(m.slot, share, { foods, prefs, prices, budgetLeft: slotBudget }), slotBudget);
  }

  const totals = () => ({ kcal: sum(meals.flatMap((m) => m.items), "kcal"), protein: sum(meals.flatMap((m) => m.items), "protein") });

  // A few cheap additions, each in the meal that is furthest behind on protein, until the gap is small,
  // the day's calories are met, or the extra money runs out. Upgrades are never added here.
  const added = new Set();
  for (let i = 0; i < 4; i++) {
    const t = totals();
    const gap = { protein: targets.protein - t.protein, kcal: targets.kcal - t.kcal };
    if (gap.protein <= targets.protein * 0.08 || t.kcal >= targets.kcal * 1.05) break;
    const order = meals
      .map((m) => ({ m, behind: targets.protein * SLOT_SHARE[m.slot] - sum(m.items, "protein") }))
      .sort((a, b) => b.behind - a.behind);
    let placed = false;
    for (const { m } of order) {
      const { cheap } = affordableAdditions({ gap, foods, prefs, budgetLeft: budgetCap - spentSoFar(), prices, have, slot: m.slot, exclude: new Set([...added, ...m.items.map((x) => x.foodId)]), limit: 1 });
      const pick = cheap[0];
      if (!pick || pick.cost[1] + spentSoFar() > budgetCap) continue;
      const { value: _v, perServingMax: _p, ...clean } = pick; // internal ranking fields are not stored on the meal
      m.items.push({ ...clean, source: "addition" });
      added.add(pick.foodId);
      placed = true;
      break;
    }
    if (!placed) break;
  }

  const t = totals();
  const gap = { protein: Math.max(0, Math.round(targets.protein - t.protein)), kcal: Math.max(0, Math.round(targets.kcal - t.kcal)) };
  const suggestions = gap.protein > 0 || gap.kcal > 150
    ? affordableAdditions({ gap: { protein: gap.protein, kcal: gap.kcal }, foods, prefs, budgetLeft: budgetCap - spentSoFar(), prices, have, exclude: added })
    : { cheap: [], upgrades: [] };
  const strip = (list) => list.map(({ value, perServingMax, ...rest }) => rest);

  const out = meals.map((m) => ({ slot: m.slot, items: m.items, ...slotTotals(m.items) }));
  const extra = out.reduce((c, m) => addCost(c, m.cost), [0, 0]);
  return {
    targets,
    meals: out,
    totals: { kcal: Math.round(t.kcal), protein: r1(t.protein) },
    extraCost: extra,
    shortfall: gap,
    suggestions: { cheap: strip(suggestions.cheap), upgrades: strip(suggestions.upgrades) },
    dropped,
    budget: { cap: Number.isFinite(budgetCap) ? budgetCap : null, left: Number.isFinite(budgetCap) ? Math.max(0, budgetCap - extra[1]) : null },
  };
}

/* ── "What do you have right now?" ────────────────────────────────────────────────────────────────── */

const ALIASES = {
  vegetables: ["Mixed vegetables"], veggies: ["Mixed vegetables"], sabzi: ["Mixed vegetables"],
  chicken: ["Chicken curry", "Chicken breast"], eggs: ["Boiled egg"], egg: ["Boiled egg"],
  roti: ["Chapati"], chapatis: ["Chapati"], chapati: ["Chapati"], peanuts: ["Roasted peanuts"], chana: ["Roasted chana", "Boiled chana"],
  paneer: ["Paneer curry", "Paneer"], fruit: ["Banana", "Guava", "Apple"], bananas: ["Banana"], soya: ["Soya chunks"],
};

function resolveChip(chip, foods) {
  const c = normName(chip);
  for (const n of ALIASES[c] ?? []) {
    const f = foods.find((x) => x.name === n);
    if (f) return [f];
  }
  const exact = foods.filter((f) => normName(f.name) === c);
  return exact.length ? exact : foods.filter((f) => matchesName(f, c));
}

const ROLE = (f) => (["staple", "mixed", "breakfast"].includes(f.category) ? "staple" : f.category === "curry" ? "curry" : f.category === "veg" ? "veg" : "extra");

/* Turns the foods someone has into portions that fit what is left of their day.
   Quantities are in Indian units; the food is already theirs, so it costs nothing extra.
   remaining { kcal, protein } is what this meal should roughly deliver. */
export function buildFromAvailable({ available, remaining, foods, prefs }) {
  const chosen = [];
  const skipped = [];
  const seen = new Set();
  for (const chip of available) {
    const options = resolveChip(chip, foods);
    const ok = options.find((f) => !rejection(f, prefs, { haveIt: true }));
    if (!ok) {
      skipped.push({ name: chip, reason: options.length ? "not safe for your diet or allergies" : "not in our food list yet" });
      continue;
    }
    if (!seen.has(ok.id)) chosen.push(ok);
    seen.add(ok.id);
  }
  if (!chosen.length) return { items: [], kcal: 0, protein: 0, skipped, shortBy: { kcal: remaining.kcal, protein: remaining.protein } };

  const by = (role) => chosen.filter((f) => ROLE(f) === role);
  const staple = by("staple").sort((a, b) => b.protein / b.calories - a.protein / a.calories)[0];
  const curry = by("curry").sort((a, b) => b.protein - a.protein)[0];
  const veg = by("veg")[0];
  const extras = by("extra").sort((a, b) => b.protein / Math.max(b.calories, 1) - a.protein / Math.max(a.calories, 1));

  const items = [];
  const put = (f, q) => f && q > 0 && items.push(makeItem(f, q, { included: true, type: "included", source: "available" }));
  put(curry, 1);
  put(veg, 1);

  // protein from the extras (eggs, curd, milk, peanuts...), without letting any one of them run away
  let protein = sum(items, "protein");
  for (const f of extras) {
    if (protein >= remaining.protein) break;
    const q = clamp(snap((remaining.protein - protein) / Math.max(f.protein, 1), stepOf(f)), stepOf(f), Math.min(maxQty(f), 3));
    put(f, q);
    protein += f.protein * q;
  }

  // the rice or roti fills whatever calories are still open
  if (staple) put(staple, clamp(snap((remaining.kcal - sum(items, "kcal")) / staple.calories, stepOf(staple)), 1, maxQty(staple)));

  const kcal = Math.round(sum(items, "kcal"));
  const p = r1(sum(items, "protein"));
  return { items, kcal, protein: p, skipped, shortBy: { kcal: Math.max(0, Math.round(remaining.kcal - kcal)), protein: Math.max(0, Math.round(remaining.protein - p)) } };
}
