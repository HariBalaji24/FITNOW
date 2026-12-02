/* Small helpers shared by the group tabs. */

export const ago = (iso) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

export const errorText = (err, fallback = "Something went wrong") => err?.response?.data?.message || fallback;

export const card = "on-dark rounded-2xl border border-white/10 bg-navy";
export const sectionTitle = "mb-4 font-display text-3xl font-black uppercase md:text-4xl";

/* A shared workout's exercises as short "Name 3x10" parts, for previews. */
export const brief = (list) => list.map((e) => `${e.name} ${e.sets}x${e.reps}`);
