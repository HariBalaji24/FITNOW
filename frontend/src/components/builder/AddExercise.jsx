import { useState } from "react";
import { EXERCISES, MUSCLES } from "../../lib/exercises";

/* Small form to add one exercise to a day. Picks from known exercises or takes any name. */
const AddExercise = ({ onAdd, busy, taken }) => {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);

  const clean = name.trim();
  const dupe = taken.some((t) => t.toLowerCase() === clean.toLowerCase());
  const valid = clean.length > 0 && !dupe && sets >= 1 && sets <= 10 && reps >= 1 && reps <= 100;

  const submit = (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    onAdd({ name: clean, sets, reps, muscle: muscle || EXERCISES[clean] || "Full body", note: "" });
    setName("");
    setMuscle("");
  };

  return (
    <form onSubmit={submit} className="on-dark mb-8 rounded-2xl border border-gold/40 bg-navy p-5">
      <h2 className="font-display text-2xl font-extrabold uppercase text-gold">Add an exercise</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-[1.6fr_1fr_6rem_6rem_auto] md:items-end">
        <div>
          <label htmlFor="add-name" className="text-xs font-semibold text-white/60">Exercise</label>
          <input
            id="add-name" list="add-exercise-list" value={name} maxLength={60} placeholder="Search or type your own"
            onChange={(e) => {
              setName(e.target.value);
              if (EXERCISES[e.target.value]) setMuscle(EXERCISES[e.target.value]);
            }}
            className="fn-field"
          />
          <datalist id="add-exercise-list">
            {Object.keys(EXERCISES).map((n) => <option key={n} value={n} />)}
          </datalist>
        </div>
        <div>
          <label htmlFor="add-muscle" className="text-xs font-semibold text-white/60">Muscle group</label>
          <select id="add-muscle" value={muscle} onChange={(e) => setMuscle(e.target.value)} className="fn-field">
            <option value="">Auto</option>
            {MUSCLES.map((m) => <option key={m}>{m}</option>)}
          </select>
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
          className="rounded-md bg-gold px-5 py-3 text-sm font-bold uppercase tracking-wider text-ink transition-transform hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0"
        >
          Add
        </button>
      </div>
      {dupe && <p className="mt-2 text-sm text-white/70">That exercise is already on this day.</p>}
    </form>
  );
};

export default AddExercise;
