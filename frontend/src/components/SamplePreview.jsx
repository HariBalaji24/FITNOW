/* Made-up example content shown to signed-out visitors, so the Today and Workouts pages show what
   they would get. Nothing here is real data, and it says so. */

const Frame = ({ label, children }) => (
  <section aria-label={label} className="on-dark relative overflow-hidden rounded-2xl border border-white/10 bg-navy p-5 md:p-7">
    <span className="absolute right-4 top-4 rounded-full border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white/60">Sample</span>
    {children}
  </section>
);

const DAY_SAMPLE = [
  ["Barbell Squat", "4 × 8", "Legs"],
  ["Bench Press", "4 × 8", "Chest"],
  ["Seated Row", "3 × 10", "Back"],
  ["Overhead Press", "3 × 10", "Shoulders"],
  ["Plank", "3 × 40", "Core"],
];

export const TodaySample = () => (
  <Frame label="Sample of the Today page">
    <p className="text-xs font-bold uppercase tracking-wider text-gold">Today · Push and legs</p>
    <h2 className="mt-1 pr-20 font-display text-4xl font-black uppercase leading-none">5 exercises, about 50 minutes</h2>
    <ul className="mt-5 grid gap-2">
      {DAY_SAMPLE.map(([name, scheme, muscle]) => (
        <li key={name} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-2.5">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-white/65">{scheme} · {muscle}</span>
        </li>
      ))}
    </ul>
    <p className="mt-4 text-sm text-white/60">Plus today's meals, your streak and one-tap changes like "I'm sore today".</p>
  </Frame>
);

const WEEK = [
  ["Push", "Chest, Shoulders"],
  ["Pull", "Back, Arms"],
  ["Rest", ""],
  ["Legs", "Legs, Core"],
  ["Upper", "Chest, Back"],
  ["Rest", ""],
  ["Rest", ""],
];

export const WorkoutsSample = () => (
  <Frame label="Sample of a weekly plan">
    <h2 className="pr-20 font-display text-4xl font-black uppercase leading-none">A week, planned</h2>
    <ol className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {WEEK.map(([focus, muscles], i) => (
        <li key={i} className={`rounded-xl border px-4 py-3 ${focus === "Rest" ? "border-white/10 text-white/50" : "border-white/20"}`}>
          <p className="text-xs font-bold uppercase tracking-wider text-white/50">Day {i + 1}</p>
          <p className="font-display text-2xl font-extrabold uppercase">{focus}</p>
          {muscles && <p className="text-xs text-white/60">{muscles}</p>}
        </li>
      ))}
    </ol>
    <p className="mt-4 text-sm text-white/60">Yours is built from your equipment, schedule and goal, then you can edit any day.</p>
  </Frame>
);
