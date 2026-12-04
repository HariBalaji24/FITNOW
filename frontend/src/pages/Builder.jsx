import { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate, Btn } from "../components/ui";
import { EXERCISES, FOCUS, FOCUS_MUSCLES, toMuscle } from "../lib/exercises";
import { plural } from "../lib/plural";
import DayTabs from "../components/builder/DayTabs";
import ExerciseRow from "../components/builder/ExerciseRow";
import pullup from "../assets/photos/pullup.webp";

let nextId = 1;
const blank = (over = {}) => ({ id: nextId++, name: "", sets: 3, reps: 10, note: "", userNote: "", muscle: "", ...over });
const emptyWeek = () => Array.from({ length: 7 }, () => ({ focus: "", exercises: [] }));

const Builder = () => {
  const { token, url, id } = useContext(Context);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [week, setWeek] = useState(emptyWeek);
  const [active, setActive] = useState(0);
  const [hadPlan, setHadPlan] = useState(false);
  const [saving, setSaving] = useState(false);
  const loaded = useRef(false);

  /* Start from the current plan if there is one, so it can be edited. */
  useEffect(() => {
    if (!token || loaded.current) return;
    loaded.current = true;
    axios
      .get(`${url}/plan/structured`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        const days = r.data.days || [];
        if (!days.length) return;
        setHadPlan(true);
        const w = emptyWeek();
        for (const d of days) {
          if (d.day < 1 || d.day > 7) continue;
          w[d.day - 1] = {
            focus: d.focus || "",
            exercises: d.exercises.map((e) => blank({ name: e.name, sets: e.sets, reps: e.reps, note: e.note, userNote: e.userNote, muscle: toMuscle(e.muscles) })),
          };
        }
        setWeek(w);
      })
      .catch(() => {});
  }, [token, url]);

  if (!token) {
    return <SignInGate image={pullup} title="Build your week." body="Sign in to make your own workout plan." />;
  }

  const day = week[active];
  const isRest = day.focus === "Rest";
  const setDay = (patch) => setWeek((w) => w.map((d, i) => (i === active ? { ...d, ...patch } : d)));
  const setEx = (id, patch) => setDay({ exercises: day.exercises.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const addEx = (over) => setDay({ exercises: [...day.exercises, blank(over)] });
  const removeEx = (id) => setDay({ exercises: day.exercises.filter((e) => e.id !== id) });
  const move = (i, dir) => {
    const list = [...day.exercises];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setDay({ exercises: list });
  };

  const pickFocus = (f) => setDay({ focus: f, exercises: f === "Rest" ? [] : day.exercises });

  /* A day with nothing on it counts as rest. */
  const effective = week.map((d) => {
    const named = d.exercises.filter((e) => e.name.trim());
    const rest = d.focus === "Rest" || (!d.focus && named.length === 0);
    return { ...d, focus: rest ? "Rest" : d.focus, exercises: rest ? [] : named, rest };
  });
  const training = effective.filter((d) => !d.rest);
  const exerciseCount = training.reduce((s, d) => s + d.exercises.length, 0);

  const problems = [];
  if (training.length < 2) problems.push("Plan at least two training days.");
  effective.forEach((d, i) => {
    if (d.rest) return;
    if (!d.focus) problems.push(`Day ${i + 1}: choose a focus.`);
  });

  const save = async () => {
    if (problems.length) {
      toast.error(problems[0]);
      return;
    }
    if (hadPlan && !window.confirm("This replaces your current plan and clears the exercises you have ticked off. Continue?")) return;
    setSaving(true);
    try {
      await axios.post(
        `${url}/plan/custom`,
        {
          days: effective.map((d) => ({
            focus: d.focus,
            exercises: d.exercises.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, note: e.note, userNote: e.userNote, muscle: e.muscle || EXERCISES[e.name] || "Full body" })),
          })),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      queryClient.invalidateQueries({ queryKey: ["workouts", id] });
      toast.success("Plan saved. Reviewing it now.");
      navigate("/app/workouts/review");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save your plan");
    } finally {
      setSaving(false);
    }
  };

  const chip = (on) =>
    `rounded-lg border px-4 py-2 text-sm font-semibold transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 ${
      on ? "border-gold bg-gold text-ink" : "border-white/20 bg-white/[0.04] hover:border-gold/70"
    }`;

  const suggestions = (FOCUS_MUSCLES[day.focus] || [])
    .flatMap((m) => Object.keys(EXERCISES).filter((n) => EXERCISES[n] === m))
    .filter((n) => !day.exercises.some((e) => e.name === n))
    .slice(0, 10);

  return (
    <>
      <PageHero
        image={pullup}
        position="50% 30%"
        title="Build your week"
        sub="Pick a focus for each day and add your exercises. When you save, our AI coach reviews the plan."
      />
      <Page flush className="pb-32">
        <DayTabs week={week} effective={effective} active={active} setActive={setActive} />

        <section id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${active}`} className="mt-6 rounded-2xl border border-white/10 bg-navy p-5 md:p-7">
          <h2 className="font-display text-3xl font-extrabold uppercase">Day {active + 1} focus</h2>
          <div role="radiogroup" aria-label="Focus" className="mt-4 flex flex-wrap gap-2.5">
            {FOCUS.map((f) => (
              <button key={f} type="button" role="radio" aria-checked={day.focus === f} onClick={() => pickFocus(f)} className={chip(day.focus === f)}>
                {f}
              </button>
            ))}
          </div>

          {isRest ? (
            <p className="mt-8 text-white/70">Rest day. Nothing to add.</p>
          ) : (
            <>
              <ul className="mt-8 space-y-4">
                {day.exercises.map((e, i) => (
                  <ExerciseRow key={e.id} e={e} i={i} count={day.exercises.length} setEx={setEx} move={move} removeEx={removeEx} />
                ))}
              </ul>

              <datalist id="exercise-list">
                {Object.keys(EXERCISES).map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Btn variant="line" onClick={() => addEx()} disabled={day.exercises.length >= 15}>
                  + Add exercise
                </Btn>
              </div>

              {suggestions.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm font-semibold text-white/55">Quick add for {day.focus}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {suggestions.map((n) => (
                      <button key={n} type="button" onClick={() => addEx({ name: n, muscle: EXERCISES[n] })} className={chip(false)}>
                        + {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!day.focus && <p className="mt-6 text-sm text-white/55">Choose a focus above to see exercise suggestions.</p>}
            </>
          )}
        </section>
      </Page>

      {/* Save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-page/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-10">
          <p className="text-sm text-white/70">
            <span className="font-semibold text-white">{plural(training.length, "training day")}</span> · {plural(exerciseCount, "exercise")}
            {problems.length > 0 && <span className="ml-3 text-gold">{problems[0]}</span>}
          </p>
          <Btn onClick={save} disabled={saving || problems.length > 0}>
            {saving ? "Saving…" : "Save and review with AI →"}
          </Btn>
        </div>
      </div>
    </>
  );
};

export default Builder;
