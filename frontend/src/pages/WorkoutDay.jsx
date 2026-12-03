import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { Context } from "../context/context";
import { Page, PageHero, PageSkeleton, SignInGate, Btn, EASE } from "../components/ui";
import { parseExercises, isRestDay } from "../lib/plan";
import press from "../assets/photos/press.webp";
import SetLogger from "../components/habits/SetLogger";
import AddExercise from "../components/builder/AddExercise";
import PartialDone from "../components/habits/PartialDone";
import { RestBar, SessionBar, useRestTimer, useSessionClock } from "../components/habits/Timers";

const Workoutforeachday = () => {
  const { day: dayParam } = useParams();
  const dayNo = Number(dayParam);
  const { id, url, token, refreshStreak } = useContext(Context);
  const timer = useRestTimer(90);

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
  const finished = allDone;
  const session = useSessionClock(finished);
  const locked = !session.active && !finished;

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
        <p className="mt-3 max-w-md text-white/70">
          {state === "missing" ? `Your plan has no Day ${dayParam}.` : "Check your connection and try again."}
        </p>
        <div className="mt-6">
          <Btn to="/workouts">Back to my week</Btn>
        </div>
      </Page>
    );
  }

  const totalSets = exercises.reduce((n, e) => n + (e.sets || 0), 0);
  const totalKcal = exercises.reduce((n, e) => n + (e.kcal || 0), 0);
  const pct = exercises.length ? completed / exercises.length : 0;
  const hasDay = (n) => Array.isArray(week) && week.some((d) => Number(d.day) === n);
  const dayLink = "inline-flex min-h-11 items-center rounded-md border border-white/20 px-4 py-2 text-sm font-semibold text-white/75 transition-colors hover:border-gold hover:text-gold";

  return (
    <>
      <PageHero
        compact
        eyebrow={`Day ${String(plan.day).padStart(2, "0")}`}
        title={plan.focus}
        stats={rest ? undefined : [["Exercises", exercises.length], ["Sets", totalSets], ...(totalKcal ? [["Kcal", totalKcal]] : [])]}
        sub={
          rest
            ? "Rest is part of the plan. Recover well, you earned it."
            : allDone
              ? "Session complete. This is what consistency looks like."
              : "One exercise at a time, and you will get there."
        }
      />
      <Page flush>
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
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link to="/workouts" className="inline-flex min-h-11 items-center font-semibold text-white/70 transition-colors hover:text-gold">
            ← All days
          </Link>
          <nav aria-label="Other days" className="flex gap-2">
            {hasDay(dayNo - 1) && <Link to={`/workouts/${dayNo - 1}`} className={dayLink}>← Day {dayNo - 1}</Link>}
            {hasDay(dayNo + 1) && <Link to={`/workouts/${dayNo + 1}`} className={dayLink}>Day {dayNo + 1} →</Link>}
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
              {editing && <AddExercise busy={saving} taken={exercises.map((e) => e.name)} onAdd={(ex) => saveDay([...asList, ex], "Exercise added")} />}

              <ol className="grid gap-4">
                {exercises.map((ex, index) => {
                  const isDone = !!done[index];
                  return (
                    <motion.li
                      key={`${ex.name}-${index}`}
                      layout="position"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, ease: EASE, delay: index * 0.04 }}
                      className={`on-dark grid grid-cols-[auto_1fr] gap-x-5 rounded-2xl border p-5 transition-colors duration-300 sm:p-6 ${
                        isDone ? "border-gold/60 bg-navy" : "border-white/10 bg-navy"
                      }`}
                    >
                      <button
                        onClick={() => toggleDone(index, ex.name)}
                        aria-pressed={isDone}
                        aria-label={isDone ? `Mark ${ex.name} not done` : `Mark ${ex.name} done`}
                        className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-200 hover:scale-105 ${
                          isDone ? "border-gold bg-gold text-ink" : "border-white/30 text-white/40 hover:border-gold hover:text-gold"
                        }`}
                      >
                        {isDone ? (
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7" />
                          </svg>
                        ) : (
                          <span className="font-display text-xl font-extrabold">{index + 1}</span>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className={`font-display text-3xl font-extrabold uppercase leading-tight sm:text-4xl ${isDone ? "text-gold" : ""}`}>{ex.name}</h2>
                          {editing && (
                            <button
                              onClick={() => removeAt(index)}
                              disabled={saving}
                              aria-label={`Remove ${ex.name}`}
                              title="Remove from this day"
                              className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/60 transition-colors hover:border-white hover:bg-white hover:text-ink disabled:opacity-40"
                            >
                              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="M2 2l10 10M12 2L2 12" />
                              </svg>
                            </button>
                          )}
                        </div>

                        <p className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
                          <span className="rounded-full bg-gold px-3 py-1 text-ink">{ex.sets && ex.reps ? `${ex.sets} × ${ex.reps}` : ex.scheme || "–"}</span>
                          {ex.muscles && <span className="rounded-full border border-white/20 px-3 py-1 text-white/80">{ex.muscles}</span>}
                          {ex.kcal && <span className="rounded-full border border-white/20 px-3 py-1 text-white/80">~{ex.kcal} kcal</span>}
                          {ex.sets > 0 && isDone && loggedCount(ex.name) > 0 && loggedCount(ex.name) < ex.sets && (
                            <span className="rounded-full border border-gold/60 px-3 py-1 text-gold">Partial: {loggedCount(ex.name)} of {ex.sets} sets</span>
                          )}
                        </p>

                        {ex.note && <p className="mt-3 text-sm leading-relaxed text-white/70">{ex.note.charAt(0).toUpperCase() + ex.note.slice(1)}</p>}
                        {ex.userNote && <p className="mt-2 text-sm italic text-white/60">Your note: {ex.userNote}</p>}

                        <SetLogger
                          exercise={ex.name}
                          day={plan.day}
                          defaultReps={ex.reps || ""}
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
            </div>
          </div>
        )}
      </Page>
      {!finished && <RestBar timer={timer} />}
    </>
  );
};

export default Workoutforeachday;
