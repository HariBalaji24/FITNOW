import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { motion, useReducedMotion } from "framer-motion";
import { Context } from "../context/context";
import { Page, PageCover, PageSkeleton, SignInGate, Btn, EASE } from "../components/ui";
import { parseExercises, isRestDay, uniqueMuscles } from "../lib/plan";
import { trainingPhoto } from "../lib/photos";
import { exerciseInfo, partsOf, equipmentOf, restOf, demoUrl, tidy } from "../lib/exerciseInfo";
import { coachLine, TIPS, warmup, cooldown } from "../lib/motivation";
import press from "../assets/photos/press.webp";
import SetLogger from "../components/habits/SetLogger";
import AddExercise from "../components/builder/AddExercise";
import PartialDone from "../components/habits/PartialDone";
import { RestBar, SessionBar, useRestTimer, useSessionClock, useStored } from "../components/habits/Timers";

/* A short burst of dots when the last exercise is ticked. Skipped for people who prefer reduced motion. */
const Burst = () => {
  const reduce = useReducedMotion();
  if (reduce) return null;
  const colours = ["#c6f432", "#e3fb9c", "#f4f5ef", "#8fb81f"];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: 30 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/3 h-2.5 w-2.5 rounded-full"
          style={{ background: colours[i % 4] }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: Math.cos(i * 0.9) * (150 + (i % 5) * 45), y: Math.sin(i * 0.9) * (130 + (i % 4) * 40) + 140, opacity: 0, scale: 0.4 }}
          transition={{ duration: 1.5, ease: EASE }}
        />
      ))}
    </div>
  );
};

/* A tick-list the person can work through, for the warm-up and the cool-down. */
const Checklist = ({ title, items, accent }) => {
  const [ticked, setTicked] = useState({});
  return (
    <div>
      <h3 className={`font-display text-xl font-extrabold uppercase ${accent ? "text-gold" : ""}`}>{title}</h3>
      <ul className="mt-2 space-y-1">
        {items.map((t, i) => (
          <li key={t}>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-sm leading-snug text-white/80">
              <input type="checkbox" checked={!!ticked[i]} onChange={() => setTicked((v) => ({ ...v, [i]: !v[i] }))} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c6f432]" />
              <span className={ticked[i] ? "text-white/45 line-through" : ""}>{t}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Workoutforeachday = () => {
  const { day: dayParam } = useParams();
  const dayNo = Number(dayParam);
  const { id, url, token, refreshStreak } = useContext(Context);
  const dateKey = new Date().toLocaleDateString("en-CA");
  const storeKey = (what) => (id && Number.isInteger(dayNo) ? `fn-${what}-${id}-${dayNo}-${dateKey}` : undefined);
  const timer = useRestTimer(90, storeKey("rest"));

  const [plan, setPlan] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | missing | error
  const [done, setDone] = useState({}); // today's ticks: { exerciseIndex: true }
  const [sets, setSets] = useState({});
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tickRev, setTickRev] = useState(0);

  // The day itself, from the shared plan cache so it opens instantly
  const { data: week, isError: weekError } = useQuery({
    queryKey: ["workouts", id],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getworkouts/${id}`)).data,
  });
  /* If today's session was changed on the Today page (10 minutes, sore, at home...), this day shows that version. */
  const { data: today, isPending: todayPending } = useQuery({
    queryKey: ["today", id],
    enabled: !!id,
    staleTime: 0,
    queryFn: async () => (await axios.get(`${url}/today`)).data,
  });
  const adj = today?.adjustment && today.day === dayNo ? today : null;
  const planned = Array.isArray(week) ? week.find((d) => Number(d.day) === dayNo) : undefined;
  const found = useMemo(() => (adj && planned ? { ...planned, focus: adj.focus, exercises: adj.text } : planned), [adj, planned]);
  useEffect(() => {
    if ((!week && !weekError) || todayPending) {
      setState("loading");
      return;
    }
    setPlan(found || null);
    setState(week ? (found ? "ready" : "missing") : "error");
  }, [week, weekError, found, todayPending]);

  useEffect(() => {
    setDone({});
    setEditing(false);
  }, [dayNo]);
  useEffect(() => {
    if (adj) setEditing(false);
  }, [adj]);

  const resetAdjust = async () => {
    try {
      await axios.delete(`${url}/today/adjust`);
      await queryClient.invalidateQueries({ queryKey: ["today", id] });
      setTickRev((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not reset today's workout.");
    }
  };

  // Today's ticks for this day
  useEffect(() => {
    if (!id || !Number.isInteger(dayNo)) return;
    let cancelled = false;
    axios
      .get(`${url}/getchangedworkout/${id}`, { params: { day: dayNo } })
      .then((r) => {
        if (cancelled) return;
        const obj = {};
        for (const row of r.data || []) obj[row.exercise] = !!row.isdone;
        setDone(obj);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id, url, dayNo, tickRev]);

  const exercises = plan ? parseExercises(plan.exercises) : [];
  const rest = plan ? isRestDay(plan) : false;
  const names = exercises.map((e) => e.name).join("|");

  const loadSets = useCallback(async () => {
    const list = names ? names.split("|") : [];
    if (!id || list.length === 0) return;
    try {
      const res = await axios.get(`${url}/sets/${id}`, { params: { exercise: list }, paramsSerializer: { indexes: null } });
      setSets(res.data);
      return res.data;
    } catch (err) {
      console.log(err);
      return null;
    }
  }, [id, url, names]);

  useEffect(() => {
    if (state === "ready" && !rest) loadSets();
  }, [state, rest, loadSets]);

  const completed = exercises.reduce((n, _, i) => n + (done[i] ? 1 : 0), 0);
  const allDone = !rest && exercises.length > 0 && completed === exercises.length;

  const wasDone = useRef(null);
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    // celebrate only when the last tick happens on this page, not when a finished day is opened
    if (wasDone.current === false && allDone) {
      setBurst(true);
      const t = setTimeout(() => setBurst(false), 1800);
      return () => clearTimeout(t);
    }
    if (state === "ready") wasDone.current = allDone;
  }, [allDone, state]);

  const asList = exercises.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, note: e.note, userNote: e.userNote, muscle: e.muscles, kcal: e.kcal }));

  /* Saves this day's full exercise list, then reloads the plan and today's ticks. */
  const saveDay = async (list, okMsg) => {
    setSaving(true);
    try {
      await axios.put(`${url}/plan/day/${dayNo}`, { exercises: list }, { headers: { Authorization: `Bearer ${token}` } });
      await queryClient.invalidateQueries({ queryKey: ["workouts", id] });
      setTickRev((n) => n + 1);
      refreshStreak();
      toast.success(okMsg);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const removeAt = (i) => {
    if (exercises.length <= 1) return toast.error("A day needs at least one exercise");
    saveDay(asList.filter((_, k) => k !== i), "Exercise removed");
  };

  const loggedCount = (name, data = sets) => data?.[name]?.today?.length ?? 0;
  const [wrapped, setWrapped] = useStored(storeKey("wrapped"), false); // the user ended the session early
  const finished = allDone || wrapped;
  const session = useSessionClock(finished, storeKey("session"));
  const locked = !session.active && !finished;

  const finishWorkout = () => {
    const left = exercises.length - completed;
    if (left > 0 && !window.confirm(`${left} ${left === 1 ? "exercise is" : "exercises are"} not ticked off. Finish today's workout anyway?`)) return;
    timer.stop();
    setWrapped(true);
    setBurst(true);
    setTimeout(() => setBurst(false), 1800);
    toast.success("Workout finished. Nice work.");
    document.getElementById("wrap-up")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const toggleDone = async (index, name) => {
    const next = !done[index];
    if (next && locked) return toast.error("Press Start on the session timer first, then tick exercises off.");
    setDone((prev) => ({ ...prev, [index]: next }));
    if (next && completed + 1 === exercises.length) timer.stop(); // last one ticked: stop the clocks
    try {
      await axios.post(`${url}/workoutdone/${id}`, { day: dayNo, exercise: index, isdone: next, name });
      refreshStreak();
    } catch (error) {
      setDone((prev) => ({ ...prev, [index]: !next })); // put it back, the save did not happen
      toast.error(error.response?.data?.message || "Could not save that. Try again.");
    }
  };

  /* A set was logged. Finished all planned sets: tick the exercise. Otherwise it still counts, as a partial. */
  const afterSet = (index, ex, fresh) => {
    const n = loggedCount(ex.name, fresh);
    const complete = ex.sets ? n >= ex.sets : false;
    if (complete && !done[index]) toggleDone(index, ex.name);
    const everything = exercises.every((_, i) => (i === index ? complete || done[i] : done[i]));
    if (everything) timer.stop();
    else timer.start();
  };

  if (!token) return <SignInGate image={press} title="Your session." body="Sign in to see today's workout." />;

  if (state === "loading") {
    return (
      <Page>
        <PageSkeleton label="Loading your workout" rows={4} />
      </Page>
    );
  }

  if (state !== "ready") {
    return (
      <Page>
        <h1 className="font-display text-5xl font-black uppercase">{state === "missing" ? "No such day" : "Could not load this day"}</h1>
        <p className="mt-3 text-white/70">
          {state === "missing" ? `Your plan has no Day ${dayParam}.` : "Check your connection and try again."}
        </p>
        <div className="mt-6">
          <Btn to="/app/workouts">Back to my week</Btn>
        </div>
      </Page>
    );
  }

  const totalSets = exercises.reduce((n, e) => n + (e.sets || 0), 0);
  const totalKcal = exercises.reduce((n, e) => n + (e.kcal || 0), 0);
  const minutes = Math.round(totalSets * 2.25 + 5);
  const muscles = uniqueMuscles(exercises);
  const nextIndex = exercises.findIndex((_, i) => !done[i]);
  const next = nextIndex >= 0 ? exercises[nextIndex] : null;
  const tip = TIPS[(completed * 3 + Object.keys(sets).length + dayNo) % TIPS.length];
  const pct = exercises.length ? completed / exercises.length : 0;
  const hasDay = (n) => Array.isArray(week) && week.some((d) => Number(d.day) === n);
  const dayLink = "inline-flex min-h-11 items-center rounded-md border border-white/20 px-4 py-2 text-sm font-semibold text-white/75 transition-colors hover:border-gold hover:text-gold";

  return (
    <>
      {burst && <Burst />}
      <PageCover
        image={trainingPhoto(plan.focus, dayNo)}
        eyebrow={`Day ${String(plan.day).padStart(2, "0")}`}
        title={plan.focus}
        sub={
          rest
            ? "Rest is part of the plan. Recover well, you earned it."
            : allDone
              ? "Session complete. This is what consistency looks like."
              : "One exercise at a time, and you will get there."
        }
      >
        {!rest && (
          <dl className="flex flex-wrap items-stretch gap-x-8 gap-y-3 text-white">
            {[
              ["Exercises", exercises.length],
              ["Sets", totalSets],
              ["Minutes", `~${minutes}`],
              ...(totalKcal ? [["Kcal", totalKcal]] : []),
            ].map(([k, v], i) => (
              <div key={k} className={i ? "border-l border-white/25 pl-8" : ""}>
                <dt className="text-xs font-bold uppercase tracking-wider text-white/65">{k}</dt>
                <dd className="mt-1 font-display text-4xl font-black leading-none md:text-5xl">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </PageCover>
      <Page flush className="!pt-4">
        {!rest && locked && (
          <div role="status" className="on-dark mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/50 bg-gold/10 px-4 py-3 text-sm">
            <p className="font-semibold">
              <span className="text-gold">Heads up:</span> start the session timer to save your workout. Sets and ticks are only saved once it is running.
            </p>
            <button onClick={session.start} className="min-h-11 rounded-md bg-gold px-4 text-xs font-bold uppercase tracking-wider text-ink">
              Start session
            </button>
          </div>
        )}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link to="/app/workouts" className="inline-flex min-h-11 items-center font-semibold text-white/70 transition-colors hover:text-gold">
            ← All days
          </Link>
          <nav aria-label="Other days" className="flex gap-2">
            {hasDay(dayNo - 1) && <Link to={`/app/workouts/${dayNo - 1}`} className={dayLink}>← Day {dayNo - 1}</Link>}
            {hasDay(dayNo + 1) && <Link to={`/app/workouts/${dayNo + 1}`} className={dayLink}>Day {dayNo + 1} →</Link>}
          </nav>
        </div>

        {rest ? (
          <div className="on-dark max-w-xl rounded-2xl border border-dashed border-white/20 bg-navy/60 p-8">
            <p className="font-display text-5xl font-black uppercase leading-none">Recovery day</p>
            <p className="mt-4 text-lg text-white/80">
              Today is all about recovery. Your body grows stronger when you rest. Sleep well and eat properly.
            </p>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
            {/* Side panel: progress, stopwatch and the customize switch */}
            <aside className="grid gap-4 lg:sticky lg:top-24">
              <div className="on-dark flex items-center gap-5 rounded-2xl border border-white/10 bg-navy p-5">
                <div className="relative h-24 w-24 shrink-0">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="10" />
                    <circle
                      cx="60" cy="60" r="52" fill="none" stroke="var(--color-gold)" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={326.7} strokeDashoffset={326.7 * (1 - pct)} className="transition-[stroke-dashoffset] duration-700"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-display text-3xl font-black text-gold">
                    {Math.round(pct * 100)}%
                  </span>
                </div>
                <div role="status">
                  <p className="font-display text-4xl font-black leading-none">
                    {completed} <span className="text-white/45">/ {exercises.length}</span>
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white/60">{allDone ? "All done today" : "done today"}</p>
                </div>
              </div>

              <div className="[&>div]:mb-0">
                <SessionBar timer={timer} session={session} finished={finished} />
              </div>

              <div className="on-dark rounded-2xl border border-white/10 bg-navy p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">Coach</p>
                <p className="mt-2 leading-snug text-white/90" role="status">
                  {coachLine({ pct, started: session.active, allDone, remaining: exercises.length - completed })}
                </p>
                {next && (
                  <button
                    type="button"
                    onClick={() => document.getElementById(`ex-${nextIndex}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                    className="mt-4 block w-full rounded-xl border border-gold/50 bg-gold/10 px-4 py-3 text-left transition-colors hover:bg-gold/20"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gold">Up next</span>
                    <span className="mt-0.5 block font-display text-2xl font-extrabold uppercase leading-tight">{next.name}</span>
                    <span className="text-sm text-white/70">{next.sets && next.reps ? `${next.sets} × ${next.reps}` : next.scheme}{next.muscles ? ` · ${next.muscles}` : ""}</span>
                  </button>
                )}
              </div>

              {adj ? (
                <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm">
                  <p className="font-bold text-gold">{adj.adjustment.label}</p>
                  <p className="mt-1 text-white/75">{adj.adjustment.summary}</p>
                  <button onClick={resetAdjust} className="mt-3 font-bold uppercase tracking-wider text-white/80 underline underline-offset-4 hover:text-gold">
                    Back to the full workout
                  </button>
                </div>
              ) : (
                <>
                  <button
                    onClick={() => setEditing((v) => !v)}
                    aria-pressed={editing}
                    className={`rounded-xl border px-5 py-3 text-sm font-bold uppercase tracking-wider transition-colors ${
                      editing ? "border-gold bg-gold text-ink" : "border-white/25 hover:border-gold hover:text-gold"
                    }`}
                  >
                    {editing ? "Done customizing" : "Customize this day"}
                  </button>
                  {editing && <p className="-mt-2 text-sm text-white/60">Add or remove exercises. Changes save as you go.</p>}
                </>
              )}
            </aside>

            {/* The exercises */}
            <div>
              <section className="on-dark mb-5 grid gap-6 rounded-2xl border border-white/10 bg-navy p-5 sm:p-6 md:grid-cols-2" aria-labelledby="about-h">
                <div>
                  <h2 id="about-h" className="font-display text-2xl font-extrabold uppercase leading-none">About this session</h2>
                  <p className="mt-3 text-sm leading-relaxed text-white/75">
                    {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"} and {totalSets} sets, about {minutes} minutes with warm-up and rests of around 90 seconds.
                    {totalKcal ? ` Roughly ${totalKcal} kcal.` : ""}
                  </p>
                  {muscles.length > 0 && (
                    <>
                      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-white/55">Muscles worked</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {muscles.map((m) => {
                          const n = exercises.filter((e) => e.muscles.toLowerCase().includes(m.toLowerCase())).length;
                          const parts = partsOf(m);
                          return (
                            <li key={m} title={parts.length ? parts.join(", ") : undefined} className="rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-sm font-semibold text-gold">
                              {m} <span className="text-white/60">· {n}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </div>
                <Checklist title="Warm up first" items={warmup(exercises[0]?.name, plan.focus)} />
              </section>

              {editing && <AddExercise busy={saving} taken={exercises.map((e) => e.name)} onAdd={(ex) => saveDay([...asList, ex], "Exercise added")} />}

              <ol className="grid gap-3">
                {exercises.map((ex, index) => {
                  const isDone = !!done[index];
                  return (
                    <motion.li
                      key={`${ex.name}-${index}`}
                      id={`ex-${index}`}
                      layout="position"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: index * 0.03 }}
                      className={`on-dark rounded-xl border p-3 transition-colors duration-300 sm:p-3.5 ${isDone ? "border-gold/60 bg-navy" : "border-white/10 bg-navy"}`}
                    >
                      {(() => {
                        const info = exerciseInfo(ex.name);
                                                                                                const meta = [...(info?.part || ex.muscles || "").split(/\s*(?:,|\/|&)\s*/), equipmentOf(ex.name), ex.kcal ? `~${ex.kcal} kcal` : ""].filter(Boolean);
                        const cue = tidy(info?.cue || ex.note);
                        const extra = info?.cue && ex.note && tidy(ex.note) !== cue ? tidy(ex.note) : "";
                        return (
                          <>
                            <div className="flex items-start gap-2.5">
                              <button
                                onClick={() => toggleDone(index, ex.name)}
                                aria-pressed={isDone}
                                aria-label={isDone ? `Mark ${ex.name} not done` : `Mark ${ex.name} done`}
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-200 ${
                                  isDone ? "border-gold bg-gold text-ink" : "border-white/30 text-white/55 hover:border-gold hover:text-gold"
                                }`}
                              >
                                {isDone ? (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M5 12.5l4.5 4.5L19 7" />
                                  </svg>
                                ) : (
                                  index + 1
                                )}
                              </button>

                              <div className="min-w-0 flex-1">
                                <h2 className={`text-base font-semibold leading-snug sm:text-lg ${isDone ? "text-gold" : ""}`}>{ex.name}</h2>
                                <p className="text-xs text-white/60 sm:text-sm">{meta.join(" · ")}</p>
                              </div>

                              <div className="flex shrink-0 items-start gap-2">
                                <p className="whitespace-nowrap text-right text-sm font-semibold text-gold">
                                  {ex.sets && ex.reps ? `${ex.sets} sets · ${ex.reps} reps` : ex.scheme || "–"}
                                </p>
                                {editing && (
                                  <button
                                    onClick={() => removeAt(index)}
                                    disabled={saving}
                                    aria-label={`Remove ${ex.name}`}
                                    title="Remove from this day"
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-white/60 transition-colors hover:border-white hover:bg-white hover:text-ink disabled:opacity-40"
                                  >
                                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                      <path d="M2 2l10 10M12 2L2 12" />
                                    </svg>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="mt-2.5 space-y-2 pl-[2.375rem]">
                            {(cue || extra || ex.userNote) && (
                              <div className="space-y-0.5 text-sm leading-snug">
                                {cue && <p className="text-white/85"><span className="mr-1.5 text-xs font-semibold text-gold">Form cue</span>{cue}</p>}
                                {extra && <p className="text-white/65">{extra}</p>}
                                {ex.userNote && <p className="italic text-white/60">Your note: {tidy(ex.userNote)}</p>}
                              </div>
                            )}
                            <p className="text-xs text-white/55">
                              {restOf(ex.name)} ·{" "}
                              <a href={demoUrl(ex.name)} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold underline-offset-4 hover:underline">
                                Watch demo<span className="sr-only"> (opens YouTube in a new tab)</span>
                              </a>
                            </p>
                            </div>
                          </>
                        );
                      })()}

                      <div className="mt-2.5 border-t border-white/10 pt-2.5 pl-[2.375rem]">
                        <SetLogger
                          exercise={ex.name}
                          day={plan.day}
                          defaultReps={ex.reps || ""}
                          plannedSets={ex.sets}
                          markedDone={isDone}
                          info={sets[ex.name]}
                          ctx={{ id, token, url }}
                          onChange={loadSets}
                          onSetLogged={(fresh) => afterSet(index, ex, fresh)}
                          locked={locked}
                        />

                        {!isDone && (
                          <PartialDone
                            exercise={ex.name}
                            day={plan.day}
                            plannedSets={ex.sets}
                            plannedReps={ex.reps}
                            ctx={{ id, token, url }}
                            locked={locked}
                            onSaved={async () => {
                              await loadSets();
                              await toggleDone(index, ex.name);
                            }}
                          />
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </ol>

              <section id="wrap-up" aria-label="Finish today's workout" className={`on-dark mt-5 rounded-2xl border bg-navy p-4 sm:p-5 ${finished ? "border-gold/60" : "border-white/10"}`}>
                {finished ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-semibold text-gold">{allDone ? "Workout complete" : "Workout finished early"}</h2>
                      {!allDone && (
                        <button type="button" onClick={() => setWrapped(false)} className="min-h-9 text-sm font-semibold text-white/70 underline-offset-4 hover:text-gold hover:underline">
                          Keep training
                        </button>
                      )}
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        ["Time", `${Math.floor(session.elapsed / 60)}:${String(session.elapsed % 60).padStart(2, "0")}`],
                        ["Exercises", `${completed} of ${exercises.length}`],
                        ["Sets logged", String(exercises.reduce((n, e) => n + loggedCount(e.name), 0))],
                        ["Volume", `${Math.round(exercises.reduce((n, e) => n + (sets[e.name]?.today ?? []).reduce((v, x) => v + x.weight * x.reps, 0), 0)).toLocaleString("en-IN")} kg`],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-white/5 px-3 py-2">
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-white/50">{k}</dt>
                          <dd className="text-lg font-semibold">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                    <p className="text-sm text-white/75">
                      <strong className="text-white">{completed} of {exercises.length}</strong> exercises done. Wrap up when you are finished for today.
                    </p>
                    <Btn onClick={finishWorkout} className="!min-h-10 !px-5 !py-2 !text-sm">Finish today's workout</Btn>
                  </div>
                )}
              </section>

              <section className={`on-dark mt-5 rounded-2xl border bg-navy p-5 sm:p-6 ${allDone ? "border-gold/60" : "border-white/10"}`}>
                <Checklist title={allDone ? "Cool down, you earned it" : "Cool down after"} items={cooldown} accent={allDone} />
              </section>
            </div>
          </div>
        )}
      </Page>
      {!finished && <RestBar timer={timer} tip={tip} />}
    </>
  );
};

export default Workoutforeachday;
