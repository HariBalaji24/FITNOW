/* The starter food catalogue. Every number is an ESTIMATE for one serving of home or mess style food,
   good enough to keep a day balanced, not medically precise. Prices are rupees per serving and are a
   range on purpose: they change with city, shop and season.

   Row: name, category, serving unit, grams, kcal, protein, carbs, fat, price min, price max, options
   options.cook      equipment of which any ONE is enough; leave out when nothing needs cooking
   options.fridge    needs a fridge to keep at all
   options.shelf     shelf life in days
   options.diet      vegan | vegetarian | eggetarian | non_vegetarian   (default vegetarian)
   options.allergens common allergens, tokens: peanut tree_nut dairy egg gluten soy fish shellfish sesame
   options.region    south | north | pan_indian   (default pan_indian)
   options.hostel    cheap, little or no cooking: a "hostel survival food"
   options.mess      the sort of thing a mess or canteen serves                                          */

const HOT = ["kettle", "induction", "microwave", "kitchen"]; // hot water is enough
const HEAT = ["induction", "microwave", "kitchen"];
const STOVE = ["induction", "kitchen"];

const rows = [
  // Breakfast and tiffin
  ["Idli", "breakfast", "piece", 40, 58, 2, 12, 0.4, 3, 6, { cook: STOVE, diet: "vegan", region: "south", mess: true }],
  ["Dosa", "breakfast", "piece", 100, 133, 3, 22, 3.5, 10, 25, { cook: STOVE, diet: "vegan", region: "south", mess: true }],
  ["Pongal", "breakfast", "plate", 200, 260, 7, 40, 8, 15, 35, { cook: STOVE, region: "south", mess: true, allergens: ["tree_nut"] }],
  ["Upma", "breakfast", "plate", 200, 230, 5, 35, 8, 12, 30, { cook: STOVE, diet: "vegan", region: "south", mess: true, allergens: ["gluten"] }],
  ["Poha", "breakfast", "plate", 180, 250, 5, 42, 7, 12, 25, { cook: STOVE, diet: "vegan", region: "north", mess: true, allergens: ["peanut"] }],
  ["Aloo paratha", "breakfast", "piece", 90, 240, 5, 34, 9, 15, 30, { cook: STOVE, region: "north", mess: true, allergens: ["gluten"] }],
  ["Plain paratha", "staple", "piece", 60, 190, 4, 27, 7, 10, 20, { cook: STOVE, region: "north", mess: true, allergens: ["gluten"] }],
  ["Moong dal chilla", "breakfast", "piece", 60, 110, 6, 14, 3, 8, 15, { cook: STOVE, diet: "vegan", region: "north" }],
  ["Oats", "breakfast", "katori", 40, 150, 5, 27, 3, 8, 15, { cook: HOT, diet: "vegan", shelf: 180, hostel: true, allergens: ["gluten"] }],
  ["Bread", "breakfast", "slice", 30, 80, 2.5, 15, 1, 3, 5, { diet: "vegan", shelf: 4, hostel: true, allergens: ["gluten"] }],

  // Rice, rotis and one-dish meals
  ["Rice", "staple", "katori", 150, 195, 4, 43, 0.4, 5, 10, { cook: STOVE, diet: "vegan", mess: true }],
  ["Chapati", "staple", "piece", 40, 104, 3.3, 18, 2.5, 3, 7, { cook: STOVE, diet: "vegan", mess: true, allergens: ["gluten"] }],
  ["Variety rice", "mixed", "plate", 200, 300, 5, 50, 9, 15, 30, { cook: STOVE, diet: "vegan", region: "south", mess: true, allergens: ["peanut"] }],
  ["Curd rice", "mixed", "plate", 200, 230, 6, 36, 6, 15, 30, { cook: STOVE, region: "south", mess: true, allergens: ["dairy"] }],
  ["Khichdi", "mixed", "plate", 250, 280, 10, 45, 6, 15, 30, { cook: STOVE, diet: "vegan", mess: true }],
  ["Vegetable pulao", "mixed", "plate", 220, 290, 6, 48, 8, 20, 40, { cook: STOVE, diet: "vegan", mess: true }],

  // Curries, dals and sides
  ["Sambar", "curry", "katori", 150, 90, 4, 13, 2.5, 5, 12, { cook: STOVE, diet: "vegan", region: "south", mess: true }],
  ["Rasam", "curry", "katori", 150, 40, 1.5, 6, 1, 3, 8, { cook: STOVE, diet: "vegan", region: "south", mess: true }],
  ["Dal", "curry", "katori", 150, 130, 7, 18, 3, 6, 14, { cook: STOVE, diet: "vegan", mess: true }],
  ["Chana masala", "curry", "katori", 150, 210, 9, 28, 7, 12, 25, { cook: STOVE, diet: "vegan", mess: true }],
  ["Rajma", "curry", "katori", 150, 190, 9, 27, 5, 12, 25, { cook: STOVE, diet: "vegan", region: "north", mess: true }],
  ["Veg kurma", "curry", "katori", 150, 180, 4, 14, 12, 10, 20, { cook: STOVE, diet: "vegan", region: "south", mess: true, allergens: ["tree_nut"] }],
  ["Paneer curry", "curry", "katori", 150, 280, 12, 8, 22, 25, 50, { cook: STOVE, fridge: true, region: "north", mess: true, allergens: ["dairy"] }],
  ["Egg curry", "curry", "katori", 150, 190, 11, 5, 13, 15, 30, { cook: STOVE, diet: "eggetarian", mess: true, allergens: ["egg"] }],
  ["Chicken curry", "curry", "katori", 150, 240, 22, 4, 15, 35, 70, { cook: STOVE, fridge: true, diet: "non_vegetarian", mess: true }],
  ["Fish curry", "curry", "katori", 150, 200, 20, 3, 12, 40, 80, { cook: STOVE, fridge: true, diet: "non_vegetarian", region: "south", mess: true, allergens: ["fish"] }],
  ["Mixed vegetables", "veg", "katori", 100, 80, 2, 9, 4, 5, 12, { cook: STOVE, diet: "vegan", mess: true }],
  ["Aloo sabzi", "veg", "katori", 100, 120, 2, 18, 5, 6, 12, { cook: STOVE, diet: "vegan", mess: true }],
  ["Sprouts", "veg", "katori", 100, 100, 7, 15, 1, 8, 15, { diet: "vegan", shelf: 2, hostel: true }],
  ["Boiled chana", "veg", "katori", 100, 160, 9, 27, 2.5, 8, 14, { cook: STOVE, diet: "vegan", shelf: 2, hostel: true }],

  // Eggs, milk and curd
  ["Boiled egg", "egg", "piece", 50, 78, 6.3, 0.6, 5.3, 7, 10, { cook: HOT, diet: "eggetarian", shelf: 21, hostel: true, mess: true, allergens: ["egg"] }],
  ["Omelette", "egg", "piece", 60, 95, 6.5, 0.8, 7.3, 8, 14, { cook: HEAT, diet: "eggetarian", mess: true, allergens: ["egg"] }],
  ["Milk", "dairy", "glass", 250, 150, 8, 12, 8, 14, 18, { shelf: 1, hostel: true, mess: true, allergens: ["dairy"] }],
  ["Curd", "dairy", "katori", 100, 60, 3.5, 4.7, 3.3, 8, 12, { shelf: 1, hostel: true, mess: true, allergens: ["dairy"] }],
  ["Buttermilk", "drink", "glass", 200, 40, 2, 3, 1.5, 5, 10, { shelf: 1, hostel: true, mess: true, allergens: ["dairy"] }],
  ["Lassi", "drink", "glass", 250, 160, 6, 22, 5, 15, 25, { shelf: 1, region: "north", allergens: ["dairy"] }],
  ["Paneer", "protein", "portion", 50, 133, 9, 1.5, 10, 18, 30, { fridge: true, shelf: 4, allergens: ["dairy"] }],

  // Fruit
  ["Banana", "fruit", "piece", 120, 105, 1.3, 27, 0.4, 4, 8, { diet: "vegan", shelf: 4, hostel: true, mess: true }],
  ["Guava", "fruit", "piece", 100, 68, 2.6, 14, 1, 8, 15, { diet: "vegan", shelf: 4, hostel: true }],
  ["Apple", "fruit", "piece", 180, 95, 0.5, 25, 0.3, 10, 25, { diet: "vegan", shelf: 10, hostel: true }],
  ["Dates", "fruit", "handful", 25, 70, 0.6, 18, 0.1, 8, 14, { diet: "vegan", shelf: 90, hostel: true }],

  // Dry snacks that keep without a fridge
  ["Roasted chana", "snack", "handful", 30, 110, 6, 18, 2, 5, 10, { diet: "vegan", shelf: 60, hostel: true }],
  ["Roasted peanuts", "snack", "handful", 30, 170, 7.5, 5, 14, 6, 12, { diet: "vegan", shelf: 60, hostel: true, allergens: ["peanut"] }],
  ["Peanut butter", "snack", "tbsp", 16, 95, 4, 3, 8, 5, 9, { diet: "vegan", shelf: 90, hostel: true, allergens: ["peanut"] }],
  ["Puffed rice", "snack", "handful", 20, 70, 1.3, 15, 0.2, 3, 6, { diet: "vegan", shelf: 30, hostel: true }],
  ["Peanut chikki", "snack", "piece", 25, 120, 3, 14, 6, 5, 10, { diet: "vegan", shelf: 60, hostel: true, allergens: ["peanut"] }],
  ["Almonds", "snack", "handful", 20, 115, 4, 4, 10, 15, 25, { diet: "vegan", shelf: 120, allergens: ["tree_nut"] }],
  ["Sattu drink", "drink", "glass", 250, 110, 6, 18, 2, 6, 10, { diet: "vegan", shelf: 60, hostel: true, region: "north" }],
  ["Soya chunks", "protein", "handful", 30, 100, 15, 10, 0.3, 6, 10, { cook: HOT, diet: "vegan", shelf: 180, hostel: true, allergens: ["soy"] }],

  // Proteins that cost more: offered as optional upgrades, never as a need
  ["Chicken breast", "protein", "katori", 100, 165, 31, 0, 3.6, 35, 60, { cook: STOVE, fridge: true, diet: "non_vegetarian" }],
  ["Whey protein", "protein", "scoop", 30, 120, 24, 3, 2, 40, 60, { shelf: 365, allergens: ["dairy"] }],
];

export default rows.map(([name, category, serving_name, serving_grams, calories, protein, carbohydrates, fat, min, max, o = {}]) => ({
  name,
  category,
  serving_name,
  serving_grams,
  calories,
  protein,
  carbohydrates,
  fat,
  estimated_min_price: min,
  estimated_max_price: max,
  requires_cooking: !!o.cook,
  required_equipment: o.cook ?? [],
  requires_refrigeration: !!o.fridge,
  shelf_life_days: o.shelf ?? null,
  diet_type: o.diet ?? "vegetarian",
  common_allergens: o.allergens ?? [],
  region: o.region ?? "pan_indian",
  hostel_friendly: !!o.hostel,
  mess_item: !!o.mess,
}));
