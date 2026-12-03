import { useContext } from "react";
import { Context } from "../../context/context";
import { Rise } from "../ui";
import Rewards from "./Rewards";
import Records from "./Records";

export const Flame = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.6 2.2c.3 2.6-.7 4.2-2.1 5.9C9 9.8 7 11.6 7 14.6A5.2 5.2 0 0 0 12.2 20a5.3 5.3 0 0 0 5.3-5.4c0-2.2-1-3.7-2-4.9-.3 1.4-1 2.2-1.9 2.6.5-3.4-.1-7.5-1-10.1z" />
  </svg>
);

const DAY = ["M", "T", "W", "T", "F", "S", "S"];
const fmt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const StreakPanel = ({ onEditGoal }) => {
  const { streak } = useContext(Context);
  if (!streak) return null;

  const { current, longest, goal, weekCount, week, badges, doneToday, atRisk } = streak;
  const pct = Math.min(100, Math.round((weekCount / goal) * 100));

  let status = "Train today to start a streak.";
  if (current > 0 && doneToday) status = "Done for today. Streak safe.";
  else if (atRisk) status = "Train today or the streak ends.";
  else if (current > 0) status = "One rest day between sessions keeps it alive.";

  return (
    <>
      <Rise className="grid gap-4 md:grid-cols-2">
        <div className="on-dark rounded-2xl border border-white/10 bg-navy p-6">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60">
            <Flame size={16} className="text-gold" /> Current streak
          </p>
          <p className="mt-2 font-display text-8xl font-black leading-none text-gold">
            {current}
            <span className="ml-2 text-2xl font-extrabold uppercase text-white/60">{current === 1 ? "session" : "sessions"}</span>
          </p>
          <p className="mt-3 text-sm font-semibold text-white/80">{status}</p>
          <p className="mt-1 text-sm text-white/55">Longest: {longest}</p>
        </div>

        <div className="on-dark rounded-2xl border border-white/10 bg-navy p-6">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">This week</p>
            <button onClick={onEditGoal} className="text-xs font-bold uppercase tracking-wider text-white/60 underline-offset-4 hover:text-gold hover:underline">
              Change goal
            </button>
          </div>
          <p className="mt-2 font-display text-8xl font-black leading-none">
            {weekCount}
            <span className="ml-2 text-3xl font-extrabold text-white/60">/ {goal === 1 ? "day" : "days"}</span>
          </p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={weekCount} aria-valuemin={0} aria-valuemax={goal} aria-label="Weekly goal">
            <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-2" aria-label="Days this week">
            {week.map((d, i) => (
              <li
                key={d.date}
                title={fmt(d.date)}
                className={`flex h-10 items-center justify-center rounded-md text-xs font-bold ${
                  d.done ? "bg-gold text-ink" : d.today ? "border-2 border-gold text-gold" : d.future ? "bg-white/5 text-white/30" : "bg-white/10 text-white/50"
                }`}
              >
                <span className="sr-only">{d.done ? "Trained " : d.today ? "Today " : ""}</span>
                {DAY[i]}
              </li>
            ))}
          </ol>
          {weekCount >= goal && <p className="mt-3 text-sm font-semibold text-gold">Weekly goal hit.</p>}
        </div>
      </Rise>

      <Rewards badges={badges} />

      <Records />
    </>
  );
};

export default StreakPanel;
