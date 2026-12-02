import foodRows from "../database/data/foods.js";

/* An in-memory stand-in for the database. It understands only the queries dietcontroller.js sends. */

export const foods = foodRows.map((f, i) => ({ ...f, id: i + 1 }));
export const id = (n) => foods.find((f) => f.name === n).id;
export const state = { prefs: null, menu: [], meals: [], logs: [], prices: [], nextId: 1 };
export const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function run(sql, p = []) {
  const q = sql.replace(/\s+/g, " ").trim();
  const rows = (r) => ({ rows: r });
  if (/^(BEGIN|COMMIT|ROLLBACK)/.test(q)) return rows([]);
  if (q.startsWith("SELECT * FROM food_items")) return rows(foods);
  if (q.startsWith("SELECT * FROM diet_preferences")) return rows(state.prefs ? [state.prefs] : []);
  if (q.startsWith("SELECT diet, allergy FROM personalinfo")) return rows([{ diet: "Non-vegetarian", allergy: "peanuts" }]);
  if (q.startsWith("SELECT age, gender")) return rows([{ age: 20, gender: "Male", height: 175, weight: 68, goal: "Muscle Gain", activity: "Lightly active" }]);
  if (q.startsWith("SELECT food_item_id, price")) return rows(state.prices);
  if (q.startsWith("INSERT INTO diet_preferences")) {
    const [user_id, meal_source, daily_budget, additional_budget, use_included_food, cooking_access, refrigerator_available, preferred_region, diet_type, allergies, disliked_foods, buyable_foods] = p;
    state.prefs = { user_id, meal_source, daily_budget, additional_budget, use_included_food, cooking_access, refrigerator_available, preferred_region, diet_type, allergies, disliked_foods, buyable_foods };
    return rows([]);
  }
  if (q.startsWith("DELETE FROM hostel_menu_items")) {
    state.menu = state.menu.filter((m) => !(m.day_of_week === p[1] && m.meal_type === p[2]));
    return rows([]);
  }
  if (q.startsWith("INSERT INTO hostel_menu_items")) {
    state.menu.push({ id: state.nextId++, user_id: p[0], day_of_week: p[1], meal_type: p[2], food_item_id: p[3], included_in_fees: p[4], availability: "available" });
    return rows([]);
  }
  if (q.startsWith("SELECT * FROM hostel_menu_items")) return rows(state.menu.filter((m) => p.length < 2 || m.day_of_week === p[1]));
  if (q.startsWith("SELECT 1 FROM diet_meals")) return rows(state.meals.filter((m) => m.meal_date === p[1]).slice(0, 1));
  if (q.startsWith("SELECT meal_type, status FROM diet_meals") || q.startsWith("SELECT meal_type, status, calories")) return rows(state.meals.filter((m) => m.meal_date === p[1]));
  if (q.startsWith("SELECT * FROM diet_meals")) return rows(state.meals.filter((m) => m.meal_date === p[1]));
  if (q.startsWith("SELECT *, meal_date::text")) return rows(state.meals.filter((m) => m.id === p[0]).map((m) => ({ ...m, d: m.meal_date })));
  if (q.startsWith("INSERT INTO diet_meals")) {
    const [user_id, meal_date, meal_type, items, calories, protein, cost_min, cost_max, status] = p;
    let m = state.meals.find((x) => x.meal_date === meal_date && x.meal_type === meal_type);
    if (!m) state.meals.push((m = { id: state.nextId++, user_id, meal_date, meal_type }));
    Object.assign(m, { items: JSON.parse(items), calories, protein, cost_min, cost_max, status });
    return rows([{ id: m.id }]);
  }
  if (q.startsWith("UPDATE diet_meals SET status")) {
    state.meals.find((m) => m.id === p[0]).status = p[1];
    return rows([]);
  }
  if (q.startsWith("INSERT INTO meal_logs")) {
    state.logs.push(p);
    return rows([]);
  }
  if (q.startsWith("UPDATE diet_preferences SET disliked_foods")) {
    state.prefs.disliked_foods = [...state.prefs.disliked_foods, p[1]];
    return rows([]);
  }
  if (q.startsWith("UPDATE hostel_menu_items SET availability")) return rows([]);
  throw new Error(`fake db does not know: ${q.slice(0, 80)}`);
}

export const db = { query: async (s, p) => run(s, p), connect: async () => ({ query: async (s, p) => run(s, p), release() {} }) };
