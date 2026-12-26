export const SEV = {
  high: { label: "Fix this", cls: "bg-orange-500/20 text-orange-300" },
  medium: { label: "Improve", cls: "bg-amber-400/20 text-amber-300" },
  low: { label: "Minor", cls: "bg-white/10 text-white/70" },
};

export const scoreColour = (s) => (s >= 80 ? "text-gold" : s >= 60 ? "text-amber-300" : "text-orange-300");
export const barColour = (s) => (s >= 80 ? "bg-gold" : s >= 60 ? "bg-amber-300" : "bg-orange-400");
