import test, { mock } from "node:test";
import assert from "node:assert/strict";

/* Runs the real controller against an in-memory stand-in for the database (fakedb.js), so the endpoints
   can be checked without touching Neon. */

import { state, today, id, db } from "./fakedb.js";

mock.module("../database/database.js", { exports: { db } });
const diet = await import("../controller/dietcontroller.js");

const call = async (fn, { body, params, query } = {}) => {
  const out = { code: 200, body: null };
  await fn({ userId: 1, body, params: params ?? {}, query: query ?? {} }, { status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } });
  return out;
};

test("endpoints: setup, menu, today, swap, complete, log, build", async () => {
  // Food Setup
  let r = await call(diet.getPreferences);
  assert.equal(r.body.configured, false);
  assert.deepEqual(r.body.allergies, ["peanuts"], "starts from the profile");

  r = await call(diet.savePreferences, { body: { meal_source: "hostel_mess", use_included_food: true, additional_budget: 50, cooking_access: ["kettle"], refrigerator_available: false, diet_type: "non_vegetarian", allergies: ["peanuts"], buyable_foods: [id("Boiled egg"), id("Milk"), 9999] } });
  assert.equal(r.code, 200);
  assert.deepEqual(r.body.buyable_foods, [id("Boiled egg"), id("Milk")], "unknown foods dropped");
  assert.equal((await call(diet.savePreferences, { body: { cooking_access: ["jetpack"] } })).code, 400);

  // Mess menu for every day, with a peanut item that must never reach the plate
  const day = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date(`${today}T00:00:00Z`).getUTCDay()];
  r = await call(diet.saveHostelMenu, { body: { entries: [
    { day, meal: "breakfast", foodIds: [id("Idli"), id("Sambar"), id("Poha")] },
    { day, meal: "lunch", foodIds: [id("Rice"), id("Dal"), id("Mixed vegetables")] },
    { day, meal: "dinner", foodIds: [id("Chapati"), id("Chana masala")] },
  ] } });
  assert.equal(r.body.saved, 3);
  assert.equal((await call(diet.saveHostelMenu, { body: { entries: [{ day: "funday", meal: "lunch", foodIds: [1] }] } })).code, 400);
  r = await call(diet.getHostelMenu);
  assert.equal(r.body.menu[day].lunch.length, 3);

  // Today builds itself on first open
  r = await call(diet.getToday);
  assert.equal(r.code, 200);
  const t = r.body;
  assert.equal(t.meals.length, 4);
  assert.ok(t.targets.kcal > 2000 && t.targets.protein >= 110, JSON.stringify(t.targets));
  assert.ok(t.dropped.some((d) => d.name === "Poha" && d.reason === "allergen"));
  assert.ok(!t.meals.flatMap((m) => m.items).some((i) => i.name === "Poha"));
  assert.ok(t.budget.cap === 50 && t.extraCost[1] <= 50);
  assert.equal(t.meals.find((m) => m.slot === "lunch").source !== "suggested", true);

  // I ate this
  const lunch = t.meals.find((m) => m.slot === "lunch");
  r = await call(diet.completeMeal, { params: { mealId: lunch.id }, body: {} });
  assert.equal(r.body.meals.find((m) => m.slot === "lunch").status, "eaten");
  assert.equal((await call(diet.completeMeal, { params: { mealId: 999 }, body: {} })).code, 404);

  // Change this meal: three options, rules respected, then apply one
  const dinner = t.meals.find((m) => m.slot === "dinner");
  const chana = dinner.items.find((i) => i.name === "Chana masala");
  r = await call(diet.swapMeal, { params: { mealId: dinner.id }, body: { reason: "not_available", foodId: chana.foodId, availableFoods: ["Milk", "eggs"] } });
  assert.ok(r.body.alternatives.length >= 2);
  assert.ok(r.body.alternatives.every((a) => a.foodId !== chana.foodId && a.reason));
  assert.equal((await call(diet.swapMeal, { params: { mealId: dinner.id }, body: { reason: "bored" } })).code, 400);
  const choice = r.body.alternatives[0];
  r = await call(diet.swapMeal, { params: { mealId: dinner.id }, body: { reason: "not_available", foodId: chana.foodId, availableFoods: ["Milk", "eggs"], choose: { foodId: choice.foodId, qty: choice.qty } } });
  const newDinner = r.body.meals.find((m) => m.slot === "dinner");
  assert.ok(newDinner.items.some((i) => i.foodId === choice.foodId) && !newDinner.items.some((i) => i.foodId === chana.foodId));
  // a peanut food is refused even if the client asks for it
  r = await call(diet.swapMeal, { params: { mealId: dinner.id }, body: { reason: "dislike", foodId: choice.foodId, choose: { foodId: id("Roasted peanuts"), qty: 1 } } });
  assert.equal(r.code, 400);

  // I ate something else
  const breakfast = t.meals.find((m) => m.slot === "breakfast");
  r = await call(diet.logAlternative, { params: { mealId: breakfast.id }, body: { items: [{ foodId: id("Dosa"), qty: 2 }, { foodId: id("Boiled egg"), qty: 2 }], cost: 40 } });
  const b = r.body.meals.find((m) => m.slot === "breakfast");
  assert.equal(b.status, "other");
  assert.ok(b.kcal > 400 && b.protein > 15);
  assert.equal(state.logs.length, 1);

  // What do you have right now?
  r = await call(diet.buildFromAvailableFoods, { body: { foods: ["rice", "dal", "eggs", "peanuts"] } });
  assert.ok(r.body.items.length >= 2 && r.body.items.every((i) => i.name !== "Roasted peanuts"));
  assert.equal(r.body.skipped[0].name, "peanuts");
  assert.equal((await call(diet.buildFromAvailableFoods, { body: { foods: [] } })).code, 400);

  // Fix for the protein gap
  r = await call(diet.getAffordableAdditions);
  assert.ok(r.body.upgrades.every((u) => u.type === "optional_upgrade"));
  assert.ok(r.body.cheap.every((c) => c.type === "cheap_addition"));
});
