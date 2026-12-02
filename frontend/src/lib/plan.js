/* One parser for a day's exercise text, used by every page.
   Stored plans look like  "Squat (4x8 — note — ~32 kcal — Legs), Bench (3x10 — ...)"
   AI plans separate exercises with ", " and custom plans with " ". Both work here. */
export function parseExercises(text) {
  const out = [];
  const src = String(text || "").replace(/["{}]/g, "");
  for (const m of src.matchAll(/([^()]+?)\s*\(([^()]*)\)/g)) {
    const name = m[1].replace(/^[\s,;]+/, "").trim();
    if (!name) continue;
    let parts = m[2].split(/\s[—–]\s/).map((p) => p.trim());
    if (parts.length < 2) parts = m[2].split(/\s-\s/).map((p) => p.trim());
    const sr = (parts[0] || "").match(/(\d+)\s*[x×]\s*(\d+)/i);
    out.push({
      name,
      scheme: parts[0] || "",
      sets: sr ? Number(sr[1]) : null,
      reps: sr ? Number(sr[2]) : null,
      note: parts[1] || "",
      kcal: parseInt(String(parts[2] || "").replace(/[^\d]/g, ""), 10) || null,
      muscles: parts[3] || "",
    });
  }
  return out;
}

/* A rest day has no exercises, whatever the focus is called ("Rest", "Rest Day", ...). */
export const isRestDay = (day) => /^rest\b/i.test(String(day?.focus || "").trim()) || parseExercises(day?.exercises).length === 0;
