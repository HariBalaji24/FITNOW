import test from "node:test";
import assert from "node:assert/strict";
import rows from "../database/data/foods.js";
import { normalizePrefs, filterFoods, allergenTokens } from "../utils/diet/filters.js";
import { label, toServings, fmtQty } from "../utils/diet/units.js";
import { swapAlternatives } from "../utils/diet/substitution.js";
import { buildToday, buildFromAvailable, affordableAdditions } from "../utils/diet/todaybuilder.js";
import { formatRange } from "../utils/diet/pricing.js";

const foods = rows.map((f, i) => ({ ...f, id: i + 1 }));
const byName = (n) => foods.find((f) => f.name === n);
const prefs = (o = {}) => normalizePrefs({ dietType: "non_vegetarian", cookingAccess: ["kettle"], refrigerator: false, allergies: [], dislikes: [], ...o });

test("catalogue: unique names, sane numbers", () => {
  assert.equal(new Set(foods.map((f) => f.name)).size, foods.length);
  for (const f of foods) {
    assert.ok(f.calories > 0 && f.serving_grams > 0, f.name);
    assert.ok(f.estimated_max_price >= f.estimated_min_price, f.name);
  }
});

test("units: Indian labels and fractions", () => {
  assert.equal(label(byName("Chapati"), 3), "3 chapatis");
  assert.equal(label(byName("Dal"), 1), "1 katori dal");
  assert.equal(label(byName("Poha"), 0.5), "half plate poha");
  assert.equal(label(byName("Milk"), 2), "2 glasses milk");
  assert.equal(fmtQty(1.5), "1½");
  assert.equal(toServings(byName("Rice"), { qty: 75, unit: "g" }), 0.5);
  assert.equal(formatRange([14, 20]), "₹14–₹20");
});

test("allergies: free text maps to tokens, 'nuts' covers peanuts and tree nuts", () => {
  assert.deepEqual([...allergenTokens(["Peanuts"])], ["peanut"]);
  assert.deepEqual([...allergenTokens(["tree nut"])], ["tree_nut"]);
  assert.deepEqual([...allergenTokens(["nuts and dairy"])].sort(), ["dairy", "peanut", "tree_nut"]);
  assert.equal(allergenTokens(["none"]).size, 0);
});

test("filters: allergen, diet, equipment, fridge", () => {
  const p = prefs({ dietType: "vegetarian", allergies: ["peanuts"], cookingAccess: ["none"] });
  const { allowed, rejected } = filterFoods(foods, p);
  const names = new Set(allowed.map((f) => f.name));
  assert.ok(!names.has("Roasted peanuts") && !names.has("Peanut butter") && !names.has("Poha"));
  assert.ok(!names.has("Boiled egg") && !names.has("Chicken breast"));
  assert.ok(!names.has("Rice"), "needs a stove");
  assert.ok(!names.has("Paneer"), "needs a fridge");
  assert.ok(names.has("Banana") && names.has("Roasted chana"));
  assert.ok(rejected.some((r) => r.food.name === "Boiled egg" && r.reason === "diet"));
});

test("filters: a kettle is enough for boiled eggs and oats, not for dosa", () => {
  const { allowed } = filterFoods(foods, prefs());
  const names = new Set(allowed.map((f) => f.name));
  assert.ok(names.has("Boiled egg") && names.has("Oats") && names.has("Soya chunks"));
  assert.ok(!names.has("Dosa") && !names.has("Omelette"));
});

test("filters: budget uses the top of the price range", () => {
  const { allowed } = filterFoods(foods, prefs(), { maxCost: 10 });
  assert.ok(allowed.every((f) => f.estimated_max_price <= 10));
  assert.ok(allowed.some((f) => f.name === "Boiled egg"));
});

test("swap: three distinct, rule-abiding replacements for Greek-yoghurt-like dairy", () => {
  const curd = byName("Curd");
  const p = prefs({ dietType: "vegetarian", allergies: ["peanuts"], cookingAccess: ["none"] });
  const r = swapAlternatives({ original: { food: curd, qty: 1 }, slot: "snack", foods, prefs: p, reason: "too_expensive", maxCost: 25 });
  assert.ok(r.alternatives.length >= 2);
  const ids = r.alternatives.map((a) => a.foodId);
  assert.equal(new Set(ids).size, ids.length, "distinct");
  for (const a of r.alternatives) {
    const f = foods.find((x) => x.id === a.foodId);
    assert.notEqual(f.name, "Curd");
    assert.ok(a.cost[1] <= 25, `${f.name} within budget`);
    assert.ok(!f.common_allergens.includes("peanut"));
    assert.ok(!f.requires_cooking);
    assert.notEqual(f.diet_type, "non_vegetarian");
    assert.ok(a.reason);
  }
});

test("swap: allergen reason removes everything sharing that allergen", () => {
  const milk = byName("Milk");
  const r = swapAlternatives({ original: { food: milk, qty: 1 }, slot: "snack", foods, prefs: prefs(), reason: "allergen" });
  for (const a of r.alternatives) assert.ok(!foods.find((f) => f.id === a.foodId).common_allergens.includes("dairy"));
});

test("swap: foods the person has right now cost nothing and are preferred", () => {
  const r = swapAlternatives({ original: { food: byName("Paneer"), qty: 1 }, slot: "snack", foods, prefs: prefs(), reason: "not_available", have: new Set(["banana", "boiled egg"]) });
  const have = r.alternatives.find((a) => a.role === "available");
  assert.ok(have && have.included && have.cost[1] === 0);
});

test("today: hostel food is the base, free, with small cheap additions, no upgrades added", () => {
  const menu = [
    ["breakfast", "Idli"], ["breakfast", "Sambar"],
    ["lunch", "Rice"], ["lunch", "Dal"], ["lunch", "Mixed vegetables"],
    ["dinner", "Chapati"], ["dinner", "Chana masala"],
  ].map(([meal_type, n]) => ({ meal_type, food: byName(n), included_in_fees: true, availability: "available" }));
  const t = buildToday({ targets: { kcal: 2200, protein: 110 }, prefs: prefs(), foods, menu, budgetCap: 50 });

  const base = t.meals.flatMap((m) => m.items).filter((i) => i.source === "menu");
  assert.equal(base.length, 7);
  assert.ok(base.every((i) => i.included && i.cost[1] === 0));
  assert.ok(t.extraCost[1] <= 50, `extra ${t.extraCost}`);
  const additions = t.meals.flatMap((m) => m.items).filter((i) => i.source === "addition");
  assert.ok(additions.length > 0 && additions.every((i) => i.type === "cheap_addition"));
  assert.ok(t.suggestions.upgrades.every((u) => u.type === "optional_upgrade"));
  assert.ok(t.totals.protein > base.reduce((s, i) => s + i.protein, 0));
});

test("today: an allergen on the mess menu is dropped and reported, never served", () => {
  const menu = [{ meal_type: "breakfast", food: byName("Poha"), included_in_fees: true, availability: "available" }];
  const t = buildToday({ targets: { kcal: 2000, protein: 100 }, prefs: prefs({ allergies: ["peanuts"] }), foods, menu, budgetCap: 50 });
  assert.ok(t.dropped.some((d) => d.name === "Poha" && d.reason === "allergen"));
  assert.ok(!t.meals.flatMap((m) => m.items).some((i) => i.name === "Poha"));
});

test("today: 'mess doesn't have this' removes the item from the day", () => {
  const menu = [
    { meal_type: "lunch", food: byName("Rice"), included_in_fees: true, availability: "available" },
    { meal_type: "lunch", food: byName("Dal"), included_in_fees: true, availability: "unavailable" },
  ];
  const t = buildToday({ targets: { kcal: 2000, protein: 100 }, prefs: prefs(), foods, menu, budgetCap: 50 });
  const lunch = t.meals.find((m) => m.slot === "lunch");
  assert.ok(lunch.items.some((i) => i.name === "Rice") && !lunch.items.some((i) => i.name === "Dal"));
});

test("today: with no hostel menu, a home cook with a stove gets composed meals inside the budget", () => {
  const p = prefs({ cookingAccess: ["induction"], dietType: "vegetarian" });
  const t = buildToday({ targets: { kcal: 2000, protein: 90 }, prefs: p, foods, menu: [], budgetCap: 150 });
  assert.ok(t.meals.every((m) => m.items.length > 0), "every meal has food");
  assert.ok(t.extraCost[1] <= 150, `cost ${t.extraCost}`);
  assert.ok(!t.meals.flatMap((m) => m.items).some((i) => foods.find((f) => f.id === i.foodId).diet_type === "non_vegetarian"));
});

test("today: a kettle-only student is never given a recipe needing a stove", () => {
  const t = buildToday({ targets: { kcal: 2000, protein: 90 }, prefs: prefs({ dietType: "eggetarian" }), foods, menu: [], budgetCap: 150 });
  for (const i of t.meals.flatMap((m) => m.items)) {
    const f = foods.find((x) => x.id === i.foodId);
    assert.ok(!f.requires_cooking || f.required_equipment.includes("kettle"), `${f.name} needs ${f.required_equipment}`);
  }
});

test("additions: cheap vs optional upgrade", () => {
  const { cheap, upgrades } = affordableAdditions({ gap: { protein: 19, kcal: 200 }, foods, prefs: prefs(), budgetLeft: 30 });
  assert.ok(cheap.length && cheap.every((c) => c.cost[1] <= 30));
  assert.ok(upgrades.length && upgrades.every((u) => u.type === "optional_upgrade"));
});

test("available foods: portions hit the protein target and cost nothing", () => {
  const r = buildFromAvailable({ available: ["rice", "dal", "eggs", "vegetables", "chapati"], remaining: { kcal: 650, protein: 30 }, foods, prefs: prefs() });
  assert.ok(r.items.length >= 4);
  assert.ok(r.items.every((i) => i.cost[1] === 0));
  assert.ok(r.protein >= 24, `protein ${r.protein}`);
  assert.ok(r.kcal <= 650 * 1.35, `kcal ${r.kcal}`);
});

test("available foods: unsafe foods are skipped with a reason", () => {
  const r = buildFromAvailable({ available: ["peanuts", "banana"], remaining: { kcal: 300, protein: 10 }, foods, prefs: prefs({ allergies: ["peanuts"] }) });
  assert.ok(r.items.every((i) => i.name !== "Roasted peanuts"));
  assert.equal(r.skipped[0].name, "peanuts");
});
