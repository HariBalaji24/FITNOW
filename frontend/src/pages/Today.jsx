import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, SignInGate, Btn } from "../components/ui";
import PlanNotice from "../components/PlanNotice";
import Card from "../components/dashboard/Card";
import { Flame } from "../components/habits/StreakPanel";

const nf = (n) => Number(n).toLocaleString("en-IN");

const greeting = () => {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })) % 24;
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const QUICK = [
  { kind: "short", label: "I only have 10 minutes" },
  { kind: "sore", label: "I'm sore today" },
  { kind: "home", label: "I'm training at home" },
  { kind: "equipment", label: "I don't have this equipment" },
  { kind: "recovery", label: "Make today a recovery day" },
];

const GEAR = [
  ["barbell", "Barbell"],
  ["dumbbells", "Dumbbells"],
  ["machines", "Machines and cables"],
  ["bench", "Bench"],
  ["pullup", "Pull-up bar"],
];

const Bar = ({ value, max, label }) => (
  <div
    className="h-2.5 overflow-hidden rounded-full bg-white/15"
    role="progressbar"
    aria-valuenow={value}
    aria-valuemin={0}
    aria-valuemax={max}
    aria-label={label}
  >
    <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

const Label = ({ children }) => <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">{children}</p>;

const Today = () => {
  const { id, url, token, details, streak } = useContext(Context);
  const queryClient = useQueryClient();
  const [picking, setPicking] = useState(false);
  const [missing, setMissing] = useState([]);

  const { data, isError, refetch } = useQuery({
    queryKey: ["today", id],
    enabled: !!id,
    staleTime: 0,
    queryFn: async () => (await axios.get(`${url}/today`)).data,
  });

  const save = useMutation({
    mutationFn: async (body) => (await axios.post(`${url}/today/adjust`, body)).data,
    onSuccess: (fresh) => {
      queryClient.setQueryData(["today", id], fresh);
      setPicking(false);
      setMissing([]);
      toast.success(fresh.adjustment?.label ? `${fresh.adjustment.label} is ready` : "Updated");
    },
    onError: (e) => toast.error(e.response?.data?.message || "Could not change today. Try again."),
  });

  const reset = useMutation({
    mutationFn: async () => (await axios.delete(`${url}/today/adjust`)).data,
    onSuccess: (fresh) => {
      queryClient.setQueryData(["today", id], fresh);
      toast.success("Back to the full workout");
    },
    onError: (e) => toast.error(e.response?.data?.message || "Could not reset. Try again."),
  });

  if (!token) return <SignInGate title="Your day, decided." body="Sign in and FitNow tells you exactly what to do today." />;

  if (isError) {
    return (
      <Page>
        <PlanNotice title="Could not load today" body="Check your connection and try again." actions={[{ label: "Try again", onClick: () => refetch() }]} />
      </Page>
    );
  }

  if (!data) {
    return (
      <Page>
        <p className="font-display text-4xl font-black uppercase text-white/60" role="status">
          Loading today
        </p>
      </Page>
    );
  }

  if (!data.hasPlan) {
    return (
      <Page>
        <PlanNotice
          title="Let's set up your week"
          body="Today needs a workout plan to show. Generate one from your answers, or build your own."
          actions={[
            { label: "Set up my plan", to: "/workouts" },
            { label: "Build my own", to: "/workouts/build", variant: "line" },
          ]}
        />
      </Page>
    );
  }

  const s = streak || {};
  const total = data.exercises.length;
  const finished = total > 0 && data.doneToday >= total;
  const started = data.doneToday > 0;
  const busy = save.isPending || reset.isPending;
  const first = details?.firstname || "";
  const levelPct = s.to ? Math.round(((s.xp - s.from) / (s.to - s.from)) * 100) : 0;
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  const cta = data.rest ? "See my week" : finished ? "Review today's workout" : started ? "Continue today's workout" : "Start today's workout";
  const ctaTo = data.rest ? "/workouts" : `/workouts/${data.day}`;

  const toggleGear = (k) => setMissing((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]));

  const shown = data.exercises.slice(0, 5);
  const more = data.exercises.length - shown.length;
  const mealName = data.meal ? String(data.meal.text).split(" (")[0] : "";
  const changes = data.adjustment?.changes || [];

  return (
    <main id="main" tabIndex={-1} className="mx-auto flex w-full max-w-6xl flex-col px-5 pb-8 pt-20 outline-none md:px-10 lg:min-h-svh lg:pb-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 py-4 lg:py-5">
        <h1 className="font-display text-3xl font-black uppercase leading-none md:text-4xl lg:text-5xl">
          {greeting()}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="text-sm font-semibold text-white/65">{date}</p>
      </header>

      <div className="grid flex-1 gap-4 lg:grid-cols-12">
        {/* Today's workout, the one main action, and the quick changes */}
        <Card className="flex flex-col lg:col-span-8 !p-5 md:!p-6" aria-labelledby="today-h">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <Label>Today's workout</Label>
              <h2 id="today-h" className="mt-1.5 font-display text-5xl font-black uppercase leading-[0.9] md:text-6xl">
                {data.rest ? "Rest day" : data.focus}
              </h2>
            </div>
            {data.rest ? null : (
              <p className="pt-1 text-right text-white/80">
                <span className="block font-display text-4xl font-black leading-none text-gold md:text-5xl">~{data.minutes}</span>
                <span className="text-xs font-bold uppercase tracking-wider text-white/60">
                  min · {total} {total === 1 ? "exercise" : "exercises"}
                  {started ? ` · ${data.doneToday} done` : ""}
                </span>
              </p>
            )}
          </div>

          {data.rest ? (
            <p className="mt-3 max-w-md text-white/75">Nothing planned. Recovery is when you get stronger, so walk, eat well and sleep.</p>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Exercises today">
              {shown.map((e) => (
                <li key={e.name} className="rounded-full border border-white/15 px-3 py-1 text-sm text-white/80">
                  {e.name} <span className="text-white/50">{e.sets}×{e.reps}</span>
                </li>
              ))}
              {more > 0 && <li className="rounded-full px-2 py-1 text-sm text-white/55">+{more} more</li>}
            </ul>
          )}

          {data.adjustment && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm">
              <p className="min-w-0 text-white/80">
                <span className="font-bold text-gold">{data.adjustment.label}.</span> {data.adjustment.summary}
                {changes.length > 0 && <span className="text-white/60"> {changes.length} swapped.</span>}
              </p>
              {!started && (
                <button
                  onClick={() => reset.mutate()}
                  disabled={busy}
                  className="shrink-0 font-bold uppercase tracking-wider text-white/80 underline underline-offset-4 hover:text-gold disabled:opacity-50"
                >
                  Full workout
                </button>
              )}
            </div>
          )}

          <div className="mt-auto pt-6">
            <Btn to={ctaTo} className="w-full !py-4 text-base sm:w-auto sm:min-w-72">
              {cta}
            </Btn>
          </div>

          {/* Quick adjustments */}
          {!data.rest && (
            <section className="mt-5 border-t border-white/10 pt-4" aria-labelledby="adjust-h">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 id="adjust-h" className="font-display text-lg font-extrabold uppercase">
                  Not feeling today's plan?
                </h3>
                <p className="text-xs text-white/55">{started ? "Locked in once you start." : "Today only. Your weekly plan stays the same."}</p>
              </div>
              {!started && (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {QUICK.map((q) => {
                      const on = data.adjustment?.kind === q.kind;
                      const open = q.kind === "equipment" && picking;
                      return (
                        <button
                          key={q.kind}
                          type="button"
                          disabled={busy}
                          aria-pressed={on || open}
                          onClick={() => (q.kind === "equipment" ? setPicking((v) => !v) : save.mutate({ kind: q.kind }))}
                          className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
                            on || open ? "border-gold bg-gold text-ink" : "border-white/25 text-white/85 hover:border-gold hover:text-gold"
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>

                  {picking && (
                    <fieldset className="mt-3 rounded-xl border border-white/15 p-3">
                      <legend className="px-2 text-sm font-semibold text-white/80">What is missing?</legend>
                      <div className="flex flex-wrap items-center gap-2">
                        {GEAR.map(([k, label]) => (
                          <label
                            key={k}
                            className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
                              missing.includes(k) ? "border-gold bg-gold/15 text-gold" : "border-white/20 text-white/80 hover:border-white/50"
                            }`}
                          >
                            <input type="checkbox" className="sr-only" checked={missing.includes(k)} onChange={() => toggleGear(k)} />
                            {label}
                          </label>
                        ))}
                        <Btn type="button" disabled={busy || missing.length === 0} onClick={() => save.mutate({ kind: "equipment", equipment: missing })} className="!px-4 !py-2 sm:ml-auto">
                          Swap those exercises
                        </Btn>
                      </div>
                    </fieldset>
                  )}
                </>
              )}
            </section>
          )}
        </Card>

        {/* Right column: progress, next meal, coach */}
        <div className="grid content-stretch gap-4 lg:col-span-4 lg:grid-rows-[auto_1fr_1fr]">
          <Card delay={0.05} className="!p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <Label>This week</Label>
                <p className="mt-1 font-display text-4xl font-black leading-none">
                  {data.week.done}
                  <span className="text-2xl text-white/55"> of {data.week.planned}</span>
                </p>
                <p className="mt-1 text-xs text-white/60">workouts completed</p>
              </div>
              <div className="text-right">
                <Label>Streak</Label>
                <p className="mt-1 flex items-center justify-end gap-1 font-display text-4xl font-black leading-none text-gold">
                  <Flame size={22} /> {s.current ?? 0}
                </p>
                <p className="mt-1 text-xs text-white/60">best {s.longest ?? 0}</p>
              </div>
            </div>
            <div className="mt-3">
              <Bar value={data.week.done} max={data.week.planned} label="Workouts completed this week" />
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3 text-xs">
              <span className="font-bold uppercase tracking-wider text-white/60">Level {s.level ?? 1}</span>
              <span className="text-white/60">{nf(s.xp ?? 0)} XP · {levelPct}% to {(s.level ?? 1) + 1}</span>
            </div>
            <div className="mt-1.5">
              <Bar value={levelPct} max={100} label={`Progress to level ${(s.level ?? 1) + 1}`} />
            </div>
          </Card>

          <Card delay={0.1} className="!p-5">
            <div className="flex items-center justify-between gap-3">
              <Label>Next meal{data.meal ? ` · ${data.meal.label}` : ""}</Label>
              {data.meal?.kcal ? <span className="text-xs font-semibold text-white/60">~{data.meal.kcal} kcal</span> : null}
            </div>
            {data.meal ? (
              <>
                <p className="mt-2 line-clamp-2 text-white/90">{mealName}</p>
                {data.meal.dayKcal && <p className="mt-1.5 text-xs text-white/60">Today's target: {nf(data.meal.dayKcal)} kcal</p>}
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-white/65">No meal plan yet.</p>
                <Link to="/dietplan" className="mt-2 inline-block text-sm font-bold uppercase tracking-wider text-gold underline underline-offset-4">
                  Build my meal plan
                </Link>
              </>
            )}
          </Card>

          <Card delay={0.15} className="!p-5">
            <Label>Coach</Label>
            <p className="mt-2 line-clamp-4 text-white/90">{data.message}</p>
            <Link to="/aicoach" className="mt-2.5 inline-block text-sm font-bold uppercase tracking-wider text-white/70 underline underline-offset-4 hover:text-gold">
              Ask the coach
            </Link>
          </Card>
        </div>
      </div>
    </main>
  );
};

export default Today;
