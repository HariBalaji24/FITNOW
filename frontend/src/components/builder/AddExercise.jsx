import { useState } from "react";
import { EXERCISES, MUSCLES } from "../../lib/exercises";
import { ANATOMY } from "../../lib/anatomy";
import { Link } from "react-router-dom";
import Dropdown from "../Dropdown";

/* Small form to add one exercise to a day. Picks from known exercises or takes any name. */
const AddExercise = ({ onAdd, busy, taken }) => {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [partId, setPartId] = useState("");
  const parts = ANATOMY[muscle] || [];
  const part = parts.find((p) => p.id === partId);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);

  const clean = name.trim();
  const dupe = taken.some((t) => t.toLowerCase() === clean.toLowerCase());
  const valid = muscle !== "" && clean.length > 0 && !dupe && sets >= 1 && sets <= 10 && reps >= 1 && reps <= 100;
  const options = MUSCLES.map((m) => ({ value: m, label: m, hint: ANATOMY[m] ? `${ANATOMY[m].length} parts` : "" }));
  // Exercises to offer: the chosen part's, otherwise everything known for the group
  const known = Object.keys(EXERCISES).filter((n) => EXERCISES[n] === muscle);
  const offered = part ? part.exercises.map((e) => e[0]) : known;

  const submit = (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    onAdd({ name: clean, sets, reps, muscle, note: "" });
    setName("");
    setMuscle("");
    setPartId("");
  };

  return (
    <form onSubmit={submit} className="on-dark mb-8 rounded-2xl border border-gold/40 bg-navy p-5">
      <h2 className="font-display text-2xl font-extrabold uppercase text-gold">Add an exercise</h2>

      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,18rem)_1fr] md:items-start">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gold">Step 1</p>
          <Dropdown
            label="Muscle group" value={muscle} options={options} placeholder="Choose a muscle group"
            onChange={(m) => { setMuscle(m); setPartId(""); setName(""); }}
          />
        </div>

        {parts.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-gold">Step 2 · Which part of your {muscle.toLowerCase()}?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {parts.map((p) => (
                <button
                  key={p.id} type="button" aria-pressed={p.id === partId}
                  onClick={() => setPartId(p.id === partId ? "" : p.id)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                    p.id === partId ? "border-gold bg-gold text-ink" : "border-white/20 text-white/80 hover:border-gold"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            {part && (
              <p className="mt-3 text-sm text-white/70">
                {part.does}{" "}
                <Link to={`/app/muscles?group=${encodeURIComponent(muscle)}&part=${part.id}`} className="whitespace-nowrap text-gold underline underline-offset-2">
                  Read more
                </Link>
              </p>
            )}
          </fieldset>
        )}
      </div>

      {muscle ? (
        <div className="mt-6">
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gold">
            {parts.length > 0 ? "Step 3" : "Step 2"} · Pick the exercise
          </p>
          {offered.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {offered.map((n) => (
                <button
                  key={n} type="button" onClick={() => setName(n)} aria-pressed={clean === n}
                  title={part?.exercises.find((e) => e[0] === n)?.[1]}
                  className={`min-h-11 rounded-md border px-3 text-sm transition-colors ${
                    clean === n ? "border-gold bg-gold text-ink" : "border-gold/50 text-gold hover:bg-gold/10"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-[1.6fr_6rem_6rem_auto] md:items-end">
            <div>
              <label htmlFor="add-name" className="text-xs font-semibold text-white/60">Exercise name (or type your own)</label>
              <input id="add-name" value={name} maxLength={60} placeholder="e.g. Lateral Raise" onChange={(e) => setName(e.target.value)} className="fn-field" />
            </div>
            <div>
              <label htmlFor="add-sets" className="text-xs font-semibold text-white/60">Sets</label>
              <input id="add-sets" type="number" min={1} max={10} value={sets} onChange={(e) => setSets(Number(e.target.value))} className="fn-field" />
            </div>
            <div>
              <label htmlFor="add-reps" className="text-xs font-semibold text-white/60">Reps</label>
              <input id="add-reps" type="number" min={1} max={100} value={reps} onChange={(e) => setReps(Number(e.target.value))} className="fn-field" />
            </div>
            <button
              type="submit" disabled={!valid || busy}
              className="min-h-11 rounded-md bg-gold px-5 text-sm font-bold uppercase tracking-wider text-ink transition-transform hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0"
            >
              Add
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-white/60">Start by choosing a muscle group. Then you can pick the part and see exercises for it.</p>
      )}
      {dupe && <p role="alert" className="mt-2 text-sm text-white/70">That exercise is already on this day.</p>}
    </form>
  );
};

export default AddExercise;
