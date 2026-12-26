/* Short lines to keep a session moving. Picked by how far through the workout the person is. */
export const coachLine = ({ pct, started, allDone, remaining }) => {
  if (allDone) return "Session complete. This is what consistency looks like.";
  if (!started) return "Press start when you are ready. The first set is the hardest one.";
  if (pct === 0) return "Warm up, then make the first set count.";
  if (remaining === 1) return "Last exercise. Finish it and the day is yours.";
  if (pct >= 0.5) return "Past halfway. The hard part is behind you.";
  if (pct > 0) return "Good start. Keep the rests short and the form clean.";
  return "One exercise at a time.";
};

/* Shown while the rest timer runs. All general training advice, nothing medical. */
export const TIPS = [
  "Breathe out on the effort, in on the way back.",
  "Control the lowering part. It builds as much as the lift.",
  "Stop a rep or two before form breaks down.",
  "Drink a few sips of water between sets.",
  "Shoulders down and back, away from your ears.",
  "Add weight only when every rep of every set looks clean.",
  "A heavier set earns a longer rest. Two to three minutes is fine.",
  "Keep your core braced like someone is about to tap your stomach.",
  "Write down today's weights. Beating last time is the whole plan.",
  "Sore tomorrow is normal. Sharp pain today is a reason to stop.",
  "Full range of motion beats a heavier half rep.",
  "Look forward at one spot to keep your neck neutral.",
  "Slow is smooth, and smooth gets stronger.",
  "Protein within a couple of hours after training helps you recover.",
];

export const warmup = (first, focus) => [
  "Five minutes of easy cardio: walk, cycle or skipping rope",
  `Joint circles for the muscles you train today${focus ? ` (${String(focus).toLowerCase()})` : ""}`,
  first ? `Two light ramp-up sets of ${first}` : "Two light ramp-up sets of your first exercise",
];

export const cooldown = [
  "Walk it off for two to three minutes",
  "Stretch each muscle you trained for about 30 seconds",
  "Drink water and eat a protein-rich meal",
];
