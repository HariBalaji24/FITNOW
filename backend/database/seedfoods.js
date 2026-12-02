import foods from "./data/foods.js";

const COLS = [
  "name", "category", "serving_name", "serving_grams", "calories", "protein", "carbohydrates", "fat",
  "estimated_min_price", "estimated_max_price", "requires_cooking", "required_equipment",
  "requires_refrigeration", "shelf_life_days", "diet_type", "common_allergens", "region", "hostel_friendly", "mess_item",
];

/* Inserts the catalogue, or refreshes it when a number changes. Safe to run on every deploy:
   foods are matched by name, so the ids that people's menus point at never change. */
export async function seedFoods(db) {
  const sql = `INSERT INTO food_items (${COLS.join(", ")}) VALUES (${COLS.map((_, i) => `$${i + 1}`).join(", ")})
    ON CONFLICT (name) DO UPDATE SET ${COLS.slice(1).map((c) => `${c} = EXCLUDED.${c}`).join(", ")}`;
  for (const f of foods) await db.query(sql, COLS.map((c) => f[c]));
  return foods.length;
}
