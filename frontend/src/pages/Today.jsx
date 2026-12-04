import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, PageSkeleton, SignInGate, Btn, PageCover } from "../components/ui";
import PlanNotice from "../components/PlanNotice";
import Card from "../components/dashboard/Card";
import { Flame } from "../components/habits/StreakPanel";
import { greet, greetingName } from "../lib/greeting";
import { Icon } from "../components/home/parts";
import workoutPhoto from "../assets/photos/workout.webp";
import { quick } from "../components/home/content";
import { TodaySample } from "../components/SamplePreview";

const nf = (n) => Number(n).toLocaleString("en-IN");

/* Every option first asks "change today's workout?", and only changes it when the answer is yes. */
const QUICK = [
  {
    kind: "unwell",
    label: "I'm not feeling well",
    ask: "Sorry you are not feeling well. Do you want to change today's workout?",
    yes: [
      { kind: "sore", label: "Yes, make it light" },
      { kind: "recovery", label: "Yes, make it a recovery day" },
    ],
  },
  { kind: "short", label: "I only have 10 minutes", ask: "Cut today's workout down to about 10 minutes?", yes: [{ kind: "short", label: "Yes, shorten it" }] },
  { kind: "sore", label: "I'm sore today", ask: "Make today's session light, with about 40% fewer sets?", yes: [{ kind: "sore", label: "Yes, make it light" }] },
  { kind: "home", label: "I'm training at home", ask: "Swap the gym exercises for bodyweight moves?", yes: [{ kind: "home", label: "Yes, swap them" }] },
  { kind: "equipment", label: "I don't have this equipment" },
  { kind: "recovery", label: "Make today a recovery day", ask: "Skip today's workout and make it a recovery day? Your weekly plan stays the same.", yes: [{ kind: "recovery", label: "Yes, recovery day" }] },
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
  const { id, url, token, details, accountName, streak } = useContext(Context);
  const queryClient = useQueryClient();
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(null); // the option waiting for a yes or no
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
      setAsking(null);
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

  if (!token) return <SignInGate title="Your day, decided." body="Sign in and FitNow tells you exactly what to do today." preview={<TodaySample />} />;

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
        <PageSkeleton label="Loading today" />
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
            { label: "Set up my plan", to: "/app/workouts" },
            { label: "Build my own", to: "/app/workouts/builder", variant: "line" },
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
  const first = greetingName(details, accountName);
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  const cta = data.rest ? "See my week" : finished ? "Review today's workout" : started ? "Continue today's workout" : "Start today's workout";
  const ctaTo = data.rest ? "/app/workouts" : `/app/workouts/${data.day}`;

  const toggleGear = (k) => setMissing((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]));

  const shown = data.exercises.slice(0, 6);
  const sets = data.exercises.reduce((n, e) => n + (Number(e.sets) || 0), 0);
  const muscleList = [...new Set(data.exercises.map((e) => String(e.muscles || "").trim()).filter(Boolean))].slice(0, 3).join(", ");
  const more = data.exercises.length - shown.length;
  const mealName = data.meal ? String(data.meal.text).split(" (")[0] : "";
  const changes = data.adjustment?.changes || [];
  const question = QUICK.find((q) => q.kind === asking);

  return (
    <>
    <PageCover
      image={workoutPhoto}
      position="50% 30%"
      eyebrow={date}
      title={greet(first)}
      sub={data.rest ? "Today is for recovery." : `${data.focus} is on the plan today.`}
    >
      <dl className="flex items-stretch gap-8 text-white">
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-white/65">Streak</dt>
          <dd className="mt-1 flex items-center gap-2 font-display text-5xl font-black leading-none text-gold md:text-6xl">
            <Flame size={30} /> {s.current ?? 0}
          </dd>
        </div>
        <div className="border-l border-white/25 pl-8">
          <dt className="text-xs font-bold uppercase tracking-wider text-white/65">This week</dt>
          <dd className="mt-1 font-display text-5xl font-black leading-none md:text-6xl">
            {data.week.done}<span className="text-3xl text-white/60">/{data.week.planned}</span>
          </dd>
        </div>
      </dl>
    </PageCover>
    <main id="main" tabIndex={-1} className="mx-auto -mt-6 flex w-full max-w-6xl flex-col px-5 pb-10 outline-none md:px-10">
      {/* Quick access to the pages that are not in the navbar */}
      <nav aria-label="Quick access" className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {quick.map((q) => (
          <Link
            key={q.to}
            to={q.to}
            className="on-dark flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-navy px-2 py-2 text-sm font-bold uppercase tracking-wider transition-colors hover:border-gold hover:text-gold sm:justify-start sm:gap-3 sm:px-4"
          >
            <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold text-ink sm:flex">
              <Icon name={q.icon} />
            </span>
            <span className="truncate">{q.label}</span>
            <span className="ml-auto hidden text-xs font-medium normal-case tracking-normal text-white/55 lg:inline">{q.sub}</span>
          </Link>
        ))}
      </nav>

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
          </div>

          {!data.rest && (
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Duration", `About ${data.minutes} min`],
                ["Volume", `${total} ${total === 1 ? "exercise" : "exercises"}, ${sets} sets`],
                ["Targets", muscleList || "Full body"],
                ["Status", finished ? "Finished" : started ? `${data.doneToday} of ${total} done` : "Not started"],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-white/55">{k}</dt>
                  <dd className="mt-0.5 truncate text-sm font-semibold" title={v}>{v}</dd>
                </div>
              ))}
            </dl>
          )}

          {data.rest ? (
            <p className="mt-3 text-white/75">Rest day. Walk, eat well and sleep.</p>
          ) : (
            <ul className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10" aria-label="Exercises today">
              {shown.map((e) => (
                <li key={e.name} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-semibold">
                    {e.name}
                    {e.muscles && <span className="ml-2 font-normal text-white/50">{e.muscles}</span>}
                  </span>
                  <span className="shrink-0 font-bold text-gold">{e.sets} × {e.reps}</span>
                </li>
              ))}
              {more > 0 && <li className="px-4 py-2 text-sm text-white/55">+{more} more in the full workout</li>}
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
                      const open = asking === q.kind || (q.kind === "equipment" && picking);
                      return (
                        <button
                          key={q.kind}
                          type="button"
                          disabled={busy}
                          aria-pressed={on || open}
                          onClick={() => {
                            if (q.kind === "equipment") {
                              setAsking(null);
                              setPicking((v) => !v);
                            } else {
                              setPicking(false);
                              setAsking((v) => (v === q.kind ? null : q.kind));
                            }
                          }}
                          className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
                            on || open ? "border-gold bg-gold text-ink" : "border-white/25 text-white/85 hover:border-gold hover:text-gold"
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>

                  {question && (
                    <div role="alertdialog" aria-labelledby="ask-h" className="mt-3 rounded-xl border border-gold/50 bg-gold/10 p-4">
                      <p id="ask-h" className="font-semibold">{question.ask}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {question.yes.map((y) => (
                          <Btn key={y.kind} type="button" disabled={busy} onClick={() => save.mutate({ kind: y.kind })} className="!px-4 !py-2">
                            {y.label}
                          </Btn>
                        ))}
                        <Btn type="button" variant="line" disabled={busy} onClick={() => setAsking(null)} className="!px-4 !py-2">
                          No, keep it
                        </Btn>
                      </div>
                    </div>
                  )}

                  {picking && (
                    <fieldset className="mt-3 rounded-xl border border-white/15 p-3">
                      <legend className="px-2 text-sm font-semibold text-white/80">What is missing?</legend>
                      <div className="flex flex-wrap items-center gap-2">
                        {GEAR.map(([k, label]) => (
                          <label
                            key={k}
                            className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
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
        <div className="grid content-stretch gap-4 lg:col-span-4 lg:grid-rows-[auto_1fr]">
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
                <p className="mt-1 text-xs text-white/60">in a row</p>
              </div>
            </div>
            <div className="mt-3">
              <Bar value={data.week.done} max={data.week.planned} label="Workouts completed this week" />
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
                <Link to="/app/nutrition" className="mt-2 inline-block text-sm font-bold uppercase tracking-wider text-gold underline underline-offset-4">
                  Build my meal plan
                </Link>
              </>
            )}
          </Card>
        </div>
      </div>
    </main>
    </>
  );
};

export default Today;
