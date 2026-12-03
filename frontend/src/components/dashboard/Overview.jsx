import { useContext } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Context } from "../../context/context";
import { Btn } from "../ui";
import { isRestDay, parseExercises } from "../../lib/plan";
import { Flame } from "../habits/StreakPanel";
import { greet, greetingName } from "../../lib/greeting";
import { plural } from "../../lib/plural";
import Records from "../habits/Records";
import Card from "./Card";
import { Rings, Donut, Bars, Spark, GREENS } from "./charts";
import battle from "../../assets/photos/battle.webp";

const TZ = "Asia/Kolkata";
const todayISO = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const shiftISO = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });
const nf = (n) => Number(n).toLocaleString("en-IN");

/* The kcal written inside a meal, e.g. "Oats (1 bowl — fibre — ~320 kcal)". */
const kcalOf = (text) => {
  const m = String(text || "").match(/~?\s*(\d{2,4})\s*kcal/i);
  return m ? Number(m[1]) : 0;
};

const Stat = ({ icon, label, value, hint }) => (
  <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 backdrop-blur-sm">
    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
      {icon}
      {label}
    </p>
    <p className="mt-1 font-display text-4xl font-black leading-none text-gold">{value}</p>
    {hint && <p className="mt-1 text-xs text-white/55">{hint}</p>}
  </div>
);

const Legend = ({ color, label, value }) => (
  <li className="flex items-center justify-between gap-3 text-sm">
    <span className="flex items-center gap-2 text-white/75">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
      {label}
    </span>
    <span className="font-semibold">{value}</span>
  </li>
);

const Empty = ({ children, to, cta }) => (
  <div className="flex h-full min-h-32 flex-col items-start justify-center gap-3">
    <p className="max-w-xs text-sm text-white/65">{children}</p>
    {to && (
      <Btn to={to} variant="line" className="!px-4 !py-2.5">
        {cta}
      </Btn>
    )}
  </div>
);

const Overview = ({ days }) => {
  const { id, url, details, accountName, streak } = useContext(Context);

  const { data: overview } = useQuery({
    queryKey: ["overview", id],
    enabled: !!id,
    staleTime: 0,
    queryFn: async () => (await axios.get(`${url}/overview/${id}`)).data,
  });
  const { data: plan = [] } = useQuery({
    queryKey: ["workouts", id],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getworkouts/${id}`)).data,
  });
  const { data: diet = [] } = useQuery({
    queryKey: ["diet", id],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getdietplan/${id}`)).data,
  });
  const { data: metrics = [] } = useQuery({
    queryKey: ["metrics", id],
    enabled: !!id,
    staleTime: 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/metrics/${id}`)).data,
  });

  const today = todayISO();
  const byDate = Object.fromEntries(days.map((d) => [d.workout_date, Number(d.total_workouts)]));
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const iso = shiftISO(today, i - 6);
    return { label: weekday(iso), value: byDate[iso] || 0, highlight: iso === today };
  });
  const weekTotal = last7.reduce((n, d) => n + d.value, 0);
  const totalEx = days.reduce((n, d) => n + Number(d.total_workouts), 0);

  const name = greetingName(details, accountName);
  const s = streak || {};
  const goal = s.goal || 4;
  const levelPct = s.to ? Math.round(((s.xp - s.from) / (s.to - s.from)) * 100) : 0;

  /* Today's meals, from the saved plan. The plan has calories but no macros, so this shows calories only. */
  const dayName = new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: TZ });
  const meals = Array.isArray(diet) ? diet.find((d) => d.dayname === dayName) : null;
  const mealParts = meals
    ? [
        ["Breakfast", kcalOf(meals.breakfast)],
        ["Lunch", kcalOf(meals.lunch)],
        ["Dinner", kcalOf(meals.dinner)],
        ["Snacks", kcalOf(meals.snack1) + kcalOf(meals.snack2)],
      ]
        .filter(([, v]) => v > 0)
        .map(([label, value], i) => ({ label, value, color: GREENS[i] }))
    : [];
  const mealTotal = mealParts.reduce((n, p) => n + p.value, 0) || parseInt(String(meals?.totalcalories || "").replace(/[^\d]/g, ""), 10) || 0;

  /* Training days of the plan, with what is on each. */
  const training = (Array.isArray(plan) ? plan : []).filter((d) => !isRestDay(d));

  const weights = metrics.filter((m) => m.weight != null).slice(-12);
  const wDelta = weights.length > 1 ? Math.round((weights[weights.length - 1].weight - weights[0].weight) * 10) / 10 : null;

  const vol = overview?.days || [];
  const volBars = vol.slice(-7).map((d) => ({ label: weekday(d.date), value: Math.round(d.kg / 10) / 100, highlight: d.date === today }));
  const volDelta = overview && overview.prevWeekKg > 0 ? Math.round(((overview.weekKg - overview.prevWeekKg) / overview.prevWeekKg) * 100) : null;

  const rings = [
    { label: "Weekly goal", value: s.weekCount || 0, max: goal, color: "#c6f432" },
    { label: "Streak", value: s.current || 0, max: Math.max(7, s.longest || 0), color: "#8fb81f" },
    { label: "Level", value: s.xp ? s.xp - s.from : 0, max: s.to ? s.to - s.from : 1, color: "#5c7a12" },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Overview */}
      <Card className="lg:col-span-5 lg:row-span-1 !p-0">
        <img src={battle} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-ink/20" />
        <div className="relative p-5 md:p-7">
          <p className="text-sm font-semibold text-white/70">
            {greet(name)}
          </p>
          <h2 className="mt-1 font-display text-5xl font-black uppercase leading-[0.9]">
            Fitness <span className="text-gold">overview</span>
          </h2>
          <p className="mt-3 max-w-xs text-sm text-white/70">
            {s.current > 0 ? "You are on a roll. Keep the streak alive." : "Your first session starts the streak."}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <Stat icon={<Flame size={12} />} label="Streak" value={s.current ?? 0} hint={`best ${s.longest ?? 0}`} />
            <Stat label="This week" value={`${s.weekCount ?? 0}/${goal}`} hint="days trained" />
            <Stat label="Level" value={s.level ?? 1} hint={`${nf(s.xp ?? 0)} XP`} />
          </div>
        </div>
      </Card>

      {/* Activity rings */}
      <Card title="Activity" className="lg:col-span-4" delay={0.05}>
        <div className="flex flex-col items-center gap-6">
          <Rings rings={rings} size={190} label={`Weekly goal ${s.weekCount ?? 0} of ${goal} days, streak ${s.current ?? 0}, level ${s.level ?? 1}`} />
          <ul className="w-full space-y-3">
            <Legend color={rings[0].color} label="Weekly goal" value={`${s.weekCount ?? 0} / ${goal} d`} />
            <Legend color={rings[1].color} label="Streak" value={`${s.current ?? 0} / ${rings[1].max}`} />
            <Legend color={rings[2].color} label={`To level ${(s.level ?? 1) + 1}`} value={`${levelPct}%`} />
          </ul>
        </div>
      </Card>

      {/* Today's meals */}
      <Card title="Today's meals" className="lg:col-span-3" delay={0.1} right={<span className="text-xs font-semibold text-white/55">{dayName}</span>}>
        {mealParts.length > 0 ? (
          <div className="flex flex-col items-center gap-4">
            <Donut parts={mealParts} center={nf(mealTotal)} sub="kcal" size={140} label={`${mealTotal} calories planned today`} />
            <ul className="w-full space-y-1.5">
              {mealParts.map((p) => (
                <Legend key={p.label} color={p.color} label={p.label} value={`${p.value}`} />
              ))}
            </ul>
          </div>
        ) : (
          <Empty to="/dietplan" cta="Open diet plan">
            {diet.length ? "No calories found for today's meals." : "Build a meal plan to see today's calories here."}
          </Empty>
        )}
      </Card>

      {/* Last 7 days */}
      <Card title="Last 7 days" className="lg:col-span-4" delay={0.1} right={<span className="text-xs font-semibold text-white/55">{plural(weekTotal, "exercise")}</span>}>
        {totalEx > 0 ? (
          <Bars data={last7} height={220} label={`Exercises finished each day: ${last7.map((d) => `${d.label} ${d.value}`).join(", ")}`} />
        ) : (
          <Empty to="/workouts" cta="Open workouts">
            Tick off an exercise on a workout day and it shows up here.
          </Empty>
        )}
      </Card>

      {/* Body weight */}
      <Card
        title="Body weight"
        className="lg:col-span-4"
        delay={0.15}
        right={wDelta != null && <span className={`text-sm font-bold ${wDelta <= 0 ? "text-gold" : "text-white/70"}`}>{wDelta > 0 ? "+" : ""}{wDelta} kg</span>}
      >
        {weights.length > 1 ? (
          <>
            <p className="font-display text-5xl font-black leading-none">
              {weights[weights.length - 1].weight}
              <span className="ml-1 text-xl text-white/55">kg</span>
            </p>
            <div className="mt-3">
              <Spark height={200} points={weights.map((w) => ({ v: Number(w.weight) }))} label={`Weight from ${weights[0].weight} to ${weights[weights.length - 1].weight} kilograms`} />
            </div>
          </>
        ) : (
          <Empty to="/progress?tab=body" cta="Log measurements">
            Log your weight on two different days to see the trend.
          </Empty>
        )}
      </Card>

      {/* Training days */}
      <Card title="Your training days" className="lg:col-span-4" delay={0.2} right={<Link to="/workouts" className="inline-flex min-h-11 min-w-11 items-center justify-end text-xs font-bold uppercase tracking-wider text-gold hover:underline">All</Link>}>
        {training.length > 0 ? (
          <ul className="space-y-2.5">
            {training.slice(0, 4).map((d) => {
              const count = parseExercises(d.exercises).length;
              return (
                <li key={d.day}>
                  <Link
                    to={`/workouts/${d.day}`}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 px-3.5 py-3 transition-colors hover:border-gold/60"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 font-display text-xl font-black text-gold">
                      {String(d.day).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{d.focus}</span>
                      <span className="text-xs text-white/55">{plural(count, "exercise")}</span>
                    </span>
                    <span aria-hidden="true" className="text-gold">→</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty to="/workouts" cta="Get a plan">
            No workout plan yet.
          </Empty>
        )}
      </Card>

      {/* Weight lifted */}
      <Card
        title="Weight lifted"
        className="lg:col-span-6"
        delay={0.2}
        right={volDelta != null && <span className={`text-sm font-bold ${volDelta >= 0 ? "text-gold" : "text-white/70"}`}>{volDelta > 0 ? "+" : ""}{volDelta}% vs last week</span>}
      >
        {overview && overview.weekSets + overview.prevWeekSets > 0 ? (
          <>
            <p className="font-display text-5xl font-black leading-none">
              {nf(overview.weekKg)}
              <span className="ml-1 text-xl text-white/55">kg this week</span>
            </p>
            <p className="mb-4 mt-1 text-sm text-white/60">{plural(overview.weekSets, "set")} logged. Tonnes lifted each day, last 7 days:</p>
            <Bars data={volBars} height={110} label={`Tonnes lifted each day: ${volBars.map((d) => `${d.label} ${d.value}`).join(", ")}`} />
          </>
        ) : (
          <Empty to="/workouts" cta="Open a workout day">
            Log sets with weight and reps on a workout day. Your total lifted shows up here.
          </Empty>
        )}
      </Card>

      {/* Rewards teaser */}
      <Card title="Rewards" className="lg:col-span-6" delay={0.25} right={<Link to="/rewards" className="inline-flex min-h-11 min-w-11 items-center justify-end text-xs font-bold uppercase tracking-wider text-gold hover:underline">See all</Link>}>
        {streak ? (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Level {s.level}</span>
              <span className="text-white/60">
                {nf(s.xp)} / {nf(s.to)} XP
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={levelPct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next level">
              <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${levelPct}%` }} />
            </div>
            <p className="mt-4 text-sm text-white/70">
              {s.badges.filter((b) => b.earned).length} of {s.badges.length} badges earned.
            </p>
            <ul className="mt-3 space-y-2">
              {s.badges
                .filter((b) => !b.earned)
                .sort((a, b) => b.have / b.need - a.have / a.need)
                .slice(0, 2)
                .map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm">
                    <span>
                      <span className="font-semibold">{b.title}</span>
                      <span className="ml-2 text-white/55">{b.desc}</span>
                    </span>
                    <span className="font-bold text-gold">
                      {b.have}/{b.need}
                    </span>
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-white/60">Loading</p>
        )}
      </Card>

      <div className="lg:col-span-12">
        <Records />
      </div>
    </div>
  );
};

export default Overview;
