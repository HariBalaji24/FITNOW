/* Prices are never exact. They are a range, and a price the person told us ("it costs ₹12 near me")
   beats the catalogue range for that person from then on. */

/* overrides: { [foodId]: rupeesPerServing } */
export function priceRange(food, overrides = {}) {
  const own = overrides[food.id];
  if (own > 0) return [own, own];
  return [food.estimated_min_price, food.estimated_max_price];
}

export const costOf = (food, qty, overrides) => {
  const [lo, hi] = priceRange(food, overrides);
  return [Math.round(lo * qty), Math.round(hi * qty)];
};

export const addCost = (a, b) => [a[0] + b[0], a[1] + b[1]];

export const formatRange = ([lo, hi]) => (lo === hi ? `₹${lo}` : `₹${lo}–₹${hi}`);

/* The label shown beside an item. Included food is free; a price the person gave is shown as theirs. */
export function priceNote(item) {
  if (item.included) return "Included in hostel fees";
  if (item.priceIsYours) return `${formatRange(item.cost)} (your price)`;
  return `Estimated ${formatRange(item.cost)}`;
}
