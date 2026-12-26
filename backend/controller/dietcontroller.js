import { db } from "../database/database.js";
import { todayIST } from "../utils/time.js";
import { normalizePrefs, rejection, normName } from "../utils/diet/filters.js";
import { costOf } from "../utils/diet/pricing.js";
import { toServings, snap, clamp } from "../utils/diet/units.js";
import { swapAlternatives, SWAP_REASONS } from "../utils/diet/substitution.js";
import { buildToday, buildFromAvailable, affordableAdditions, makeItem, SLOTS, SLOT_SHARE } from "../utils/diet/todaybuilder.js";
import { dailyTargets } from "../utils/diet/targets.js";

/* The meal assistant. The catalogue and the rules in utils/diet decide what a person may be shown; this file
   only loads their data, calls those rules and saves what they choose. The signed-in user always comes from
   the token (req.userId), never from the request. */

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SOURCES = ["hostel_mess", "canteen", "home", "restaurant", "mixed"];
const ACCESS = ["none", "kettle", "induction", "microwave", "kitchen"];
const DIETS = ["vegan", "vegetarian", "eggetarian", "non_vegetarian"];
const MEAL_STATUS = ["pending", "eaten", "skipped", "other"];

const fail = (res, err, msg = "Something went wrong") => {
  console.error(msg, err);
  res.status(500).json({ message: msg });
};
const bad = (res, message) => res.status(400).json({ message });

const dayOfWeek = (date) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
const nowSlot = () => {
  const h = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }));
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 19 ? "snack" : "dinner";
};
const strings = (v, max = 30) => (Array.isArray(v) ? v : []).map((s) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, max);
const money = (v) => (v === "" || v == null ? null : Math.min(5000, Math.max(0, Number(v))));

/* ── Loading ─────────────────────────────────────────────────────────────────────────────────────── */

let foodCache = { at: 0, rows: [] };
async function loadFoods() {
  if (Date.now() - foodCache.at > 10 * 60 * 1000) {
    foodCache = { at: Date.now(), rows: (await db.query("SELECT * FROM food_items ORDER BY id")).rows };
  }
  return foodCache.rows;
}

/* Until someone fills in Food Setup, start from what they already told us in their profile. */
async function loadPrefs(userId) {
  const r = await db.query("SELECT * FROM diet_preferences WHERE user_id=$1", [userId]);
  if (r.rows[0]) return { ...r.rows[0], configured: true };
  const p = (await db.query("SELECT diet, allergy FROM personalinfo WHERE user_id=$1", [userId])).rows[0] ?? {};
  const diet = /vegan/i.test(p.diet) ? "vegan" : /non/i.test(p.diet) ? "non_vegetarian" : /egg/i.test(p.diet) ? "eggetarian" : /veg/i.test(p.diet) ? "vegetarian" : "non_vegetarian";
  return {
    user_id: userId, meal_source: "home", daily_budget: null, additional_budget: null, use_included_food: false,
    cooking_access: ["kitchen"], refrigerator_available: true, preferred_region: null, diet_type: diet,
    allergies: p.allergy && !/^none$/i.test(p.allergy) ? [p.allergy] : [], disliked_foods: [], buyable_foods: [], configured: false,
  };
}

const loadPrices = async (userId) =>
  Object.fromEntries((await db.query("SELECT food_item_id, price FROM user_food_prices WHERE user_id=$1", [userId])).rows.map((r) => [r.food_item_id, r.price]));

async function loadMenu(userId, day, foods) {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const rows = (await db.query("SELECT * FROM hostel_menu_items WHERE user_id=$1 AND day_of_week=$2 ORDER BY id", [userId, day])).rows;
  return rows.map((m) => ({ ...m, food: byId.get(m.food_item_id) })).filter((m) => m.food);
}

async function loadTargets(userId) {
  const p = (await db.query("SELECT age, gender, height, weight, goal, activity FROM personalinfo WHERE user_id=$1", [userId])).rows[0];
  return dailyTargets(p);
}

/* The most someone wants to spend today on top of food that is already free. */
function budgetCap(prefs) {
  const hostelish = prefs.use_included_food || ["hostel_mess", "canteen"].includes(prefs.meal_source);
  if (hostelish) return prefs.additional_budget ?? Math.min(50, prefs.daily_budget ?? 50);
  if (prefs.meal_source === "mixed") return prefs.additional_budget ?? prefs.daily_budget ?? 100;
  return prefs.daily_budget ?? 150;
}

const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);

/* ── Today's meals: stored in diet_meals, rebuilt only when asked or when nothing exists yet ─────────── */

async function saveMeal(userId, date, slot, items, status = "pending") {
  const kcal = sum(items, "kcal");
  const protein = sum(items, "protein");
  const cost = items.reduce((c, i) => (i.included ? c : [c[0] + i.cost[0], c[1] + i.cost[1]]), [0, 0]);
  const r = await db.query(
    `INSERT INTO diet_meals (user_id, meal_date, meal_type, items, calories, protein, cost_min, cost_max, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (user_id, meal_date, meal_type) DO UPDATE SET
       items=$4, calories=$5, protein=$6, cost_min=$7, cost_max=$8, status=$9, updated_at=NOW()
     RETURNING id`,
    [userId, date, slot, JSON.stringify(items), kcal, Math.round(protein * 10) / 10, cost[0], cost[1], status]
  );
  return r.rows[0].id;
}

async function generateDay(userId, date, { keepDone = true } = {}) {
  const [foods, prefsRow, prices, targets] = await Promise.all([loadFoods(), loadPrefs(userId), loadPrices(userId), loadTargets(userId)]);
  const menu = await loadMenu(userId, dayOfWeek(date), foods);
  const built = buildToday({ targets, prefs: normalizePrefs(prefsRow), foods, menu, prices, budgetCap: budgetCap(prefsRow) });
  const existing = (await db.query("SELECT meal_type, status FROM diet_meals WHERE user_id=$1 AND meal_date=$2", [userId, date])).rows;
  const done = new Set(keepDone ? existing.filter((m) => ["eaten", "other"].includes(m.status)).map((m) => m.meal_type) : []);
  for (const m of built.meals) if (!done.has(m.slot)) await saveMeal(userId, date, m.slot, m.items);
  return built.dropped;
}

/* Today as the Today tab needs it: meals, targets, what is still missing and the cheap way to fix it. */
async function dayState(userId, date, extra = {}) {
  const [foods, prefsRow, prices, targets] = await Promise.all([loadFoods(), loadPrefs(userId), loadPrices(userId), loadTargets(userId)]);
  const rows = (await db.query("SELECT * FROM diet_meals WHERE user_id=$1 AND meal_date=$2", [userId, date])).rows;
  const meals = SLOTS.map((s) => rows.find((r) => r.meal_type === s)).filter(Boolean).map((r) => {
    const sources = new Set(r.items.map((i) => i.source));
    return {
      id: r.id, slot: r.meal_type, status: r.status, items: r.items, kcal: Math.round(r.calories), protein: Math.round(r.protein * 10) / 10,
      cost: [r.cost_min, r.cost_max], allIncluded: r.items.length > 0 && r.items.every((i) => i.included),
      source: sources.size === 1 && sources.has("menu") ? "menu" : sources.has("menu") ? "menu_plus" : "suggested",
    };
  });

  const counted = meals.filter((m) => m.status !== "skipped");
  const totals = { kcal: Math.round(sum(counted, "kcal")), protein: Math.round(sum(counted, "protein") * 10) / 10 };
  const extraCost = counted.reduce((c, m) => [c[0] + m.cost[0], c[1] + m.cost[1]], [0, 0]);
  const cap = budgetCap(prefsRow);
  const shortfall = { kcal: Math.max(0, Math.round(targets.kcal - totals.kcal)), protein: Math.max(0, Math.round(targets.protein - totals.protein)) };
  const suggestions = shortfall.protein > 0 || shortfall.kcal > 150
    ? affordableAdditions({ gap: shortfall, foods, prefs: normalizePrefs(prefsRow), budgetLeft: Math.max(0, cap - extraCost[1]), prices, exclude: new Set(meals.flatMap((m) => m.items.map((i) => i.foodId))) })
    : { cheap: [], upgrades: [] };
  const strip = (l) => l.map(({ value, perServingMax, ...rest }) => rest);

  return {
    date, targets, meals, totals, extraCost, shortfall,
    budget: { cap, left: Math.max(0, cap - extraCost[1]) },
    suggestions: { cheap: strip(suggestions.cheap), upgrades: strip(suggestions.upgrades) },
    setupDone: prefsRow.configured,
    ...extra,
  };
}

/* ── Preferences (Food Setup) ────────────────────────────────────────────────────────────────────── */

export async function getPreferences(req, res) {
  try {
    const p = await loadPrefs(req.userId);
    res.json({ ...p, updated_at: undefined });
  } catch (err) {
    fail(res, err, "Could not load your food setup");
  }
}

export async function savePreferences(req, res) {
  try {
    const b = req.body ?? {};
    if (b.meal_source != null && !SOURCES.includes(b.meal_source)) return bad(res, "Pick where you usually eat");
    if (b.diet_type != null && !DIETS.includes(b.diet_type)) return bad(res, "Pick a diet type");
    const access = strings(b.cooking_access, 5).map((a) => a.toLowerCase());
    if (access.some((a) => !ACCESS.includes(a))) return bad(res, "Unknown cooking access");

    const foods = await loadFoods();
    const known = new Set(foods.map((f) => f.id));
    const buyable = [...new Set((Array.isArray(b.buyable_foods) ? b.buyable_foods : []).map(Number).filter((n) => known.has(n)))];
    const cur = await loadPrefs(req.userId);
    const use = b.use_included_food ?? cur.use_included_food;
    const source = b.meal_source ?? cur.meal_source;

    await db.query(
      `INSERT INTO diet_preferences (user_id, meal_source, daily_budget, additional_budget, use_included_food, cooking_access,
         refrigerator_available, preferred_region, diet_type, allergies, disliked_foods, buyable_foods, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
       ON CONFLICT (user_id) DO UPDATE SET meal_source=$2, daily_budget=$3, additional_budget=$4, use_included_food=$5,
         cooking_access=$6, refrigerator_available=$7, preferred_region=$8, diet_type=$9, allergies=$10,
         disliked_foods=$11, buyable_foods=$12, updated_at=NOW()`,
      [
        req.userId, source,
        "daily_budget" in b ? money(b.daily_budget) : cur.daily_budget,
        "additional_budget" in b ? money(b.additional_budget) : cur.additional_budget,
        !!use,
        "cooking_access" in b ? access : cur.cooking_access,
        "refrigerator_available" in b ? !!b.refrigerator_available : cur.refrigerator_available,
        "preferred_region" in b ? String(b.preferred_region || "").slice(0, 30) || null : cur.preferred_region,
        b.diet_type ?? cur.diet_type,
        "allergies" in b ? strings(b.allergies) : cur.allergies,
        "disliked_foods" in b ? strings(b.disliked_foods) : cur.disliked_foods,
        "buyable_foods" in b ? buyable : cur.buyable_foods,
      ]
    );
    res.json(await loadPrefs(req.userId));
  } catch (err) {
    fail(res, err, "Could not save your food setup");
  }
}

/* The catalogue, with the person's own prices. ?survival=1 gives just the cheap, low-cooking foods. */
export async function getFoods(req, res) {
  try {
    const [foods, prices] = await Promise.all([loadFoods(), loadPrices(req.userId)]);
    const list = req.query.survival ? foods.filter((f) => f.hostel_friendly) : foods;
    res.json(list.map((f) => ({ ...f, your_price: prices[f.id] ?? null })));
  } catch (err) {
    fail(res, err, "Could not load foods");
  }
}

export async function setPrice(req, res) {
  try {
    const foodId = Number(req.params.foodId);
    const price = Number(req.body?.price);
    if (!Number.isInteger(foodId) || !(price > 0 && price <= 5000)) return bad(res, "Enter a price in rupees");
    const foods = await loadFoods();
    if (!foods.some((f) => f.id === foodId)) return res.status(404).json({ message: "Food not found" });
    await db.query(
      `INSERT INTO user_food_prices (user_id, food_item_id, price) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, food_item_id) DO UPDATE SET price=$3, updated_at=NOW()`,
      [req.userId, foodId, price]
    );
    res.json({ foodId, price });
  } catch (err) {
    fail(res, err, "Could not save that price");
  }
}

export async function clearPrice(req, res) {
  try {
    await db.query("DELETE FROM user_food_prices WHERE user_id=$1 AND food_item_id=$2", [req.userId, Number(req.params.foodId)]);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, "Could not remove that price");
  }
}

/* ── Hostel menu ─────────────────────────────────────────────────────────────────────────────────── */

export async function getHostelMenu(req, res) {
  try {
    const foods = await loadFoods();
    const byId = new Map(foods.map((f) => [f.id, f]));
    const rows = (await db.query("SELECT * FROM hostel_menu_items WHERE user_id=$1 ORDER BY id", [req.userId])).rows;
    const menu = {};
    for (const d of DAYS) menu[d] = { breakfast: [], lunch: [], snack: [], dinner: [] };
    for (const r of rows) {
      const f = byId.get(r.food_item_id);
      if (f && menu[r.day_of_week]?.[r.meal_type]) menu[r.day_of_week][r.meal_type].push({ id: r.id, foodId: f.id, name: f.name, availability: r.availability, included_in_fees: r.included_in_fees });
    }
    res.json({ menu, items: rows.length });
  } catch (err) {
    fail(res, err, "Could not load your menu");
  }
}

/* Saves what the mess serves. Each entry REPLACES that day and meal, so the person confirms the whole list:
   { entries: [{ day, meal, foodIds: [..], included_in_fees }] }  (a single { day, meal, foodIds } also works). */
export async function saveHostelMenu(req, res) {
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : req.body?.day ? [req.body] : [];
  if (!entries.length || entries.length > 28) return bad(res, "Send the days and meals to save");
  const foods = await loadFoods();
  const known = new Set(foods.map((f) => f.id));
  for (const e of entries) {
    const day = String(e.day || "").toLowerCase();
    if (!DAYS.includes(day) || !SLOTS.includes(e.meal) || !Array.isArray(e.foodIds) || e.foodIds.length > 20) return bad(res, "That menu entry is not valid");
    if (e.foodIds.some((id) => !known.has(Number(id)))) return bad(res, "That menu has a food we do not know");
  }
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    for (const e of entries) {
      const day = e.day.toLowerCase();
      await client.query("DELETE FROM hostel_menu_items WHERE user_id=$1 AND day_of_week=$2 AND meal_type=$3", [req.userId, day, e.meal]);
      for (const id of new Set(e.foodIds.map(Number))) {
        await client.query(
          "INSERT INTO hostel_menu_items (user_id, day_of_week, meal_type, food_item_id, included_in_fees) VALUES ($1,$2,$3,$4,$5)",
          [req.userId, day, e.meal, id, e.included_in_fees !== false]
        );
      }
    }
    await client.query("COMMIT");
    res.json({ saved: entries.length });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    fail(res, err, "Could not save your menu");
  } finally {
    client.release();
  }
}

export async function patchHostelItem(req, res) {
  try {
    const { availability, included_in_fees } = req.body ?? {};
    if (availability != null && !["available", "unavailable"].includes(availability)) return bad(res, "availability must be available or unavailable");
    const r = await db.query(
      `UPDATE hostel_menu_items SET availability=COALESCE($3, availability), included_in_fees=COALESCE($4, included_in_fees)
       WHERE id=$1 AND user_id=$2 RETURNING *`,
      [Number(req.params.id), req.userId, availability ?? null, typeof included_in_fees === "boolean" ? included_in_fees : null]
    );
    if (!r.rows[0]) return res.status(404).json({ message: "Menu item not found" });
    res.json(r.rows[0]);
  } catch (err) {
    fail(res, err, "Could not update that item");
  }
}

/* ── Today ───────────────────────────────────────────────────────────────────────────────────────── */

export async function getToday(req, res) {
  try {
    const date = todayIST();
    const have = await db.query("SELECT 1 FROM diet_meals WHERE user_id=$1 AND meal_date=$2 LIMIT 1", [req.userId, date]);
    let dropped = [];
    if (!have.rows.length) dropped = await generateDay(req.userId, date);
    res.json(await dayState(req.userId, date, { dropped }));
  } catch (err) {
    fail(res, err, "Could not load today's meals");
  }
}

/* Rebuilds today's meals that are not yet eaten, for example after the menu or budget changed. */
export async function generateToday(req, res) {
  try {
    const date = todayIST();
    const dropped = await generateDay(req.userId, date);
    res.json(await dayState(req.userId, date, { dropped }));
  } catch (err) {
    fail(res, err, "Could not build today's meals");
  }
}

async function ownMeal(req) {
  const id = Number(req.params.mealId);
  if (!Number.isInteger(id)) return null;
  return (await db.query("SELECT *, meal_date::text AS d FROM diet_meals WHERE id=$1 AND user_id=$2", [id, req.userId])).rows[0] ?? null;
}

/* Prices one item the way the rest of the page does: free when it is on the mess menu or already in the room. */
function pricedItem(food, qty, { menu, have, prices }, slot) {
  const m = menu.find((x) => x.food.id === food.id && x.meal_type === slot && x.availability !== "unavailable");
  const owned = have.has(normName(food.name));
  const free = owned || !!m?.included_in_fees;
  return makeItem(food, qty, {
    included: free, type: free ? "included" : "purchased", cost: free ? [0, 0] : costOf(food, qty, prices),
    source: m ? "menu" : "swap", estimate: !free && !prices[food.id], priceIsYours: !!prices[food.id],
  });
}

/* Change this meal. Without `choose`, returns three replacements (cheapest, available, best match).
   With `choose: { foodId, qty }`, applies one of them.
   body: { reason, foodId?, availableFoods?, maximumAdditionalCost?, choose?, updateMenu? } */
export async function swapMeal(req, res) {
  try {
    const meal = await ownMeal(req);
    if (!meal) return res.status(404).json({ message: "Meal not found" });
    const b = req.body ?? {};
    if (!SWAP_REASONS.includes(b.reason)) return bad(res, "Tell us why you want to change it");

    const [foods, prefsRow, prices] = await Promise.all([loadFoods(), loadPrefs(req.userId), loadPrices(req.userId)]);
    const byId = new Map(foods.map((f) => [f.id, f]));
    const date = meal.d;
    const menu = await loadMenu(req.userId, dayOfWeek(date), foods);
    const have = new Set(strings(b.availableFoods).map(normName));
    const prefs = normalizePrefs(prefsRow);

    const target = b.foodId != null ? meal.items.find((i) => i.foodId === Number(b.foodId)) : null;
    if (b.foodId != null && !target) return bad(res, "That food is not in this meal");
    const original = target ? { food: byId.get(target.foodId), qty: target.qty } : null;
    const goal = target ? { kcal: target.kcal, protein: target.protein } : { kcal: meal.calories, protein: meal.protein };
    const others = new Set(meal.items.filter((i) => i !== target).map((i) => i.foodId));
    const exclude = new Set(original ? [] : meal.items.map((i) => i.foodId));
    for (const id of others) exclude.add(id);

    const maxCost = b.maximumAdditionalCost != null ? money(b.maximumAdditionalCost) : null;
    const ctx = {
      original, target: goal, slot: meal.meal_type, foods, prefs, reason: b.reason, have, prices, maxCost, excludeIds: exclude,
      // only what the mess serves at THIS meal counts: idli on the breakfast menu is no help at lunch
      messIds: new Set(menu.filter((m) => m.meal_type === meal.meal_type && m.availability !== "unavailable").map((m) => m.food_item_id)),
      includedIds: new Set(menu.filter((m) => m.meal_type === meal.meal_type && m.included_in_fees && m.availability !== "unavailable").map((m) => m.food_item_id)),
    };

    if (!b.choose) {
      const out = swapAlternatives(ctx);
      return res.json({ ...out, reason: b.reason, estimateNote: "Prices are estimates. Tell us what it costs near you and we will use that." });
    }

    // Applying a choice: it must be one the rules allow right now.
    const food = byId.get(Number(b.choose.foodId));
    const qty = clamp(snap(Number(b.choose.qty) || 1, 0.5), 0.5, 6);
    const allowed = swapAlternatives({ ...ctx, excludeIds: new Set() }).alternatives;
    const pick = allowed.find((a) => a.foodId === food?.id);
    const okByRules = food && !rejection(food, prefs, { haveIt: have.has(normName(food.name)) || menu.some((m) => m.meal_type === meal.meal_type && m.food_item_id === food.id), prices });
    // the reason that started the swap still applies to whatever is chosen
    const breaksReason =
      (b.reason === "cannot_cook" && food?.requires_cooking && !menu.some((m) => m.meal_type === meal.meal_type && m.food_item_id === food.id)) ||
      (b.reason === "vegetarian" && food?.diet_type === "non_vegetarian") ||
      (b.reason === "allergen" && original?.food.common_allergens.some((a) => food?.common_allergens.includes(a))) ||
      (maxCost != null && !have.has(normName(food?.name)) && costOf(food, qty, prices)[1] > maxCost && !ctx.includedIds.has(food?.id));
    if ((!okByRules && !pick) || breaksReason) return bad(res, "That food does not fit your food setup");

    const next = pricedItem(food, qty, { menu, have, prices }, meal.meal_type);
    const items = target ? meal.items.map((i) => (i === target ? next : i)) : [next];
    await saveMeal(req.userId, date, meal.meal_type, items, "pending");

    // Only when asked: remember it for good ("mess never has this", "I do not like this")
    if (b.reason === "dislike" && original) {
      await db.query("UPDATE diet_preferences SET disliked_foods = array_append(disliked_foods, $2) WHERE user_id=$1 AND NOT ($2 = ANY(disliked_foods))", [req.userId, original.food.name.toLowerCase()]);
    }
    if (b.updateMenu && original) {
      await db.query("UPDATE hostel_menu_items SET availability='unavailable' WHERE user_id=$1 AND day_of_week=$2 AND meal_type=$3 AND food_item_id=$4", [req.userId, dayOfWeek(date), meal.meal_type, original.food.id]);
    }
    res.json(await dayState(req.userId, date));
  } catch (err) {
    fail(res, err, "Could not change that meal");
  }
}

export async function completeMeal(req, res) {
  try {
    const meal = await ownMeal(req);
    if (!meal) return res.status(404).json({ message: "Meal not found" });
    const status = req.body?.status ?? "eaten";
    if (!MEAL_STATUS.includes(status) || status === "other") return bad(res, "status must be eaten, skipped or pending");
    await db.query("UPDATE diet_meals SET status=$2, updated_at=NOW() WHERE id=$1", [meal.id, status]);
    res.json(await dayState(req.userId, meal.d));
  } catch (err) {
    fail(res, err, "Could not update that meal");
  }
}

/* "I ate something else". Either foods from the list in Indian units, or just calories and protein.
   body: { description?, items?: [{ foodId, qty, unit }], calories?, protein?, cost? } */
export async function logAlternative(req, res) {
  try {
    const meal = await ownMeal(req);
    if (!meal) return res.status(404).json({ message: "Meal not found" });
    const b = req.body ?? {};
    const foods = await loadFoods();
    const byId = new Map(foods.map((f) => [f.id, f]));
    const list = Array.isArray(b.items) ? b.items.slice(0, 15) : [];

    let items = [];
    for (const it of list) {
      const f = byId.get(Number(it.foodId));
      const q = f ? toServings(f, it) : 0;
      if (!f || !(q > 0 && q <= 20)) return bad(res, "One of those foods is not valid");
      items.push(makeItem(f, Math.round(q * 100) / 100, { included: false, type: "logged", source: "logged", cost: [0, 0] }));
    }
    const description = String(b.description || "").trim().slice(0, 200);
    const cost = money(b.cost);
    if (!items.length) {
      const kcal = Number(b.calories);
      const protein = Number(b.protein) || 0;
      if (!description && !(kcal > 0)) return bad(res, "Tell us what you ate");
      items = [{ foodId: null, name: description || "Something else", qty: 1, label: description || "Something else", kcal: kcal > 0 ? Math.min(3000, Math.round(kcal)) : 0, protein: Math.min(200, protein), included: false, type: "logged", source: "logged", cost: [0, 0] }];
    }
    if (cost != null) items[0].cost = [cost, cost];

    const date = meal.d;
    await saveMeal(req.userId, date, meal.meal_type, items, "other");
    await db.query(
      "INSERT INTO meal_logs (user_id, meal_id, description, items, calories, protein, cost) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [req.userId, meal.id, description || null, JSON.stringify(items), sum(items, "kcal"), sum(items, "protein"), cost]
    );
    res.json(await dayState(req.userId, date));
  } catch (err) {
    fail(res, err, "Could not log that meal");
  }
}

/* "What do you have right now?" body: { foods: ["rice","dal","eggs"], slot? }.
   Portions are sized to what is left of today, split across the meals not yet eaten. */
export async function buildFromAvailableFoods(req, res) {
  try {
    const available = strings(req.body?.foods, 25);
    if (!available.length) return bad(res, "Pick at least one food you have");
    const date = todayIST();
    const slot = SLOTS.includes(req.body?.slot) ? req.body.slot : nowSlot();
    const [foods, prefsRow, targets] = await Promise.all([loadFoods(), loadPrefs(req.userId), loadTargets(req.userId)]);
    const rows = (await db.query("SELECT meal_type, status, calories, protein FROM diet_meals WHERE user_id=$1 AND meal_date=$2", [req.userId, date])).rows;
    const eaten = rows.filter((r) => ["eaten", "other"].includes(r.status));
    const left = { kcal: Math.max(150, targets.kcal - sum(eaten, "calories")), protein: Math.max(5, targets.protein - sum(eaten, "protein")) };
    const open = SLOTS.filter((s) => !eaten.some((e) => e.meal_type === s));
    const share = SLOT_SHARE[slot] / Math.max(0.1, open.includes(slot) ? open.reduce((s, x) => s + SLOT_SHARE[x], 0) : SLOT_SHARE[slot]);
    const remaining = { kcal: Math.round(left.kcal * share), protein: Math.round(left.protein * share) };

    const out = buildFromAvailable({ available, remaining, foods, prefs: normalizePrefs(prefsRow) });
    res.json({ slot, remaining, ...out, note: "Estimates only: portions are a guide, not medically exact." });
  } catch (err) {
    fail(res, err, "Could not build that meal");
  }
}

/* The cheap way to close today's gap, with optional upgrades kept apart. ?slot= narrows it to one meal. */
export async function getAffordableAdditions(req, res) {
  try {
    const state = await dayState(req.userId, todayIST());
    const slot = SLOTS.includes(req.query.slot) ? req.query.slot : null;
    if (!slot) return res.json({ shortfall: state.shortfall, budget: state.budget, ...state.suggestions });
    const [foods, prefsRow, prices] = await Promise.all([loadFoods(), loadPrefs(req.userId), loadPrices(req.userId)]);
    const a = affordableAdditions({ gap: state.shortfall, foods, prefs: normalizePrefs(prefsRow), budgetLeft: state.budget.left, prices, slot });
    const strip = (l) => l.map(({ value, perServingMax, ...rest }) => rest);
    res.json({ shortfall: state.shortfall, budget: state.budget, cheap: strip(a.cheap), upgrades: strip(a.upgrades) });
  } catch (err) {
    fail(res, err, "Could not load suggestions");
  }
}
