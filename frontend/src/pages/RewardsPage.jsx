import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { Context } from "../context/context";
import { plural } from "../lib/plural";
import { Page, SignInGate, Rise } from "../components/ui";
import Rewards, { Medal } from "../components/habits/Rewards";
import Card from "../components/dashboard/Card";
import { Rings } from "../components/dashboard/charts";
import shape from "../assets/photos/shape.webp";

const nf = (n) => Number(n).toLocaleString("en-IN");

/* Mirrors the points the server awards, so people can see how to earn more. */
const WAYS = [
  ["Finish an exercise", 10],
  ["Train on a new day", 25],
  ["Hit your weekly goal", 50],
  ["Log a set", 5],
  ["Log body measurements", 20],
  ["Add a progress photo", 20],
];

const groupOf = (id) =>
  id === "first" || id.startsWith("ex")
    ? "Training"
    : id.startsWith("st")
      ? "Streaks"
      : id.startsWith("wk")
        ? "Weekly goals"
        : id.startsWith("sets")
          ? "Logging"
          : "Check-ins";
const GROUPS = ["All", "Training", "Streaks", "Weekly goals", "Logging", "Check-ins"];
const STATES = ["All", "Earned", "Locked"];

const Chip = ({ on, children, onClick }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
      on ? "border-gold bg-gold text-ink" : "border-white/20 bg-white/[0.04] hover:border-gold/70"
    }`}
  >
    {children}
  </button>
);

const RewardsPage = () => {
  const { token, streak } = useContext(Context);
  const [group, setGroup] = useState("All");
  const [state, setState] = useState("All");

  if (!token) {
    return <SignInGate image={shape} title="Earn it." body="Sign in to collect badges and level up as you train." />;
  }
  if (!streak) {
    return (
      <Page>
        <p role="status" className="text-white/70">
          Loading your rewards
        </p>
      </Page>
    );
  }

  const { badges = [], xp = 0, level = 1, from = 0, to = 100 } = streak;
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);
  const into = Math.max(0, xp - from);
  const span = Math.max(1, to - from);
  const pct = Math.min(100, Math.round((into / span) * 100));
  const nextUp = [...locked].sort((a, b) => b.have / b.need - a.have / a.need).slice(0, 3);
  const shown = badges.filter(
    (b) => (group === "All" || groupOf(b.id) === group) && (state === "All" || (state === "Earned") === b.earned)
  );

  return (
    <Page className="!max-w-7xl">
      <Rise as="h1" className="font-display text-[clamp(2.75rem,6vw,4.75rem)] font-black uppercase leading-[0.9]">
        Your <span className="text-gold">rewards</span>
      </Rise>
      <p className="mt-3 max-w-xl text-white/70">Every exercise, set and check-in earns points. Points raise your level and unlock badges.</p>

      <div className="mt-8 grid gap-4 lg:grid-cols-12">
        {/* Level */}
        <Card className="lg:col-span-5">
          <div className="flex items-center gap-6">
            <div className="relative shrink-0">
              <Rings rings={[{ label: "Level", value: into, max: span, color: "#c6f432" }]} size={150} label={`Level ${level}, ${pct} percent to level ${level + 1}`} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">Level</span>
                <span className="font-display text-6xl font-black leading-none text-gold">{level}</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-4xl font-black leading-none">
                {nf(xp)} <span className="text-xl text-white/55">XP</span>
              </p>
              <p className="mt-2 text-sm text-white/70">
                {nf(to - xp)} XP to level {level + 1}
              </p>
              <div className="mt-3 h-2.5 w-full min-w-36 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next level">
                <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
        </Card>

        {/* Numbers */}
        <Card className="lg:col-span-7" delay={0.05}>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Badges", `${earned.length}/${badges.length}`],
              ["Exercises", nf(streak.total ?? 0)],
              ["Best streak", streak.longest ?? 0],
              ["Goal weeks", streak.weeksHit ?? 0],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-black/25 px-4 py-4 text-center">
                <dd className="font-display text-4xl font-black leading-none text-gold">{value}</dd>
                <dt className="mt-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">{label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-white/60">Active on {plural(streak.activeDays ?? 0, "day")} since you started.</p>
        </Card>

        {/* Next up */}
        <Card title="Next up" className="lg:col-span-7" delay={0.1}>
          {nextUp.length === 0 ? (
            <p className="text-white/70">Every badge is earned. Keep training to keep your streak and level climbing.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-3">
              {nextUp.map((b) => (
                <li key={b.id} className="flex flex-col items-center rounded-2xl border border-white/10 bg-black/25 p-4 text-center">
                  <Medal badge={b} size={84} />
                  <p className="mt-2 font-display text-xl font-extrabold uppercase leading-tight">{b.title}</p>
                  <p className="mt-1 text-xs text-white/60">{b.desc}</p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((b.have / b.need) * 100)}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-gold">
                    {b.have} / {b.need}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* How to earn */}
        <Card title="How to earn XP" className="lg:col-span-5" delay={0.15}>
          <ul className="divide-y divide-white/10 text-sm">
            {WAYS.map(([what, pts]) => (
              <li key={what} className="flex items-center justify-between py-2.5">
                <span className="text-white/80">{what}</span>
                <span className="font-display text-xl font-extrabold text-gold">+{pts}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Badge collection */}
      <section className="mt-12" aria-labelledby="collection-h">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="collection-h" className="font-display text-4xl font-black uppercase leading-none">
            Collection{" "}
            <span className="text-white/45">
              {earned.length} / {badges.length}
            </span>
          </h2>
          <Link to="/progress" className="text-sm font-bold uppercase tracking-wider text-gold hover:underline">
            Back to progress
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {GROUPS.map((g) => (
            <Chip key={g} on={group === g} onClick={() => setGroup(g)}>
              {g}
            </Chip>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATES.map((st) => (
            <Chip key={st} on={state === st} onClick={() => setState(st)}>
              {st}
            </Chip>
          ))}
        </div>

        <div className="mt-6" aria-live="polite">
          {shown.length === 0 ? (
            <p className="text-white/70">No badges match those filters.</p>
          ) : (
            <Rewards badges={shown} heading={false} columns="md:grid-cols-3 lg:grid-cols-5" />
          )}
        </div>
      </section>
    </Page>
  );
};

export default RewardsPage;
