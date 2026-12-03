import Stepper from "./Stepper";
import { EXERCISES, MUSCLES } from "../../lib/exercises";

/* One exercise in a day: name, muscle group, sets, reps, note and the move/remove buttons. */
const ExerciseRow = ({ e, i, count, setEx, move, removeEx }) => (
    <li className="rounded-xl border border-white/10 bg-ink/50 p-4">
    <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_auto_auto]">
      <div>
        <label htmlFor={`n-${e.id}`} className="text-xs font-semibold text-white/55">
          Exercise
        </label>
        <input
          id={`n-${e.id}`}
          list="exercise-list"
          value={e.name}
          maxLength={60}
          onChange={(ev) => {
            const name = ev.target.value;
            setEx(e.id, { name, muscle: EXERCISES[name] || e.muscle });
          }}
          placeholder="Barbell Squat"
          className="fn-field"
        />
      </div>
      <div>
        <label htmlFor={`m-${e.id}`} className="text-xs font-semibold text-white/55">
          Muscle group
        </label>
        <select id={`m-${e.id}`} value={e.muscle} onChange={(ev) => setEx(e.id, { muscle: ev.target.value })} className="fn-field">
          <option value="">Choose</option>
          {MUSCLES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <Stepper label="Sets" value={e.sets} min={1} max={10} onChange={(v) => setEx(e.id, { sets: v })} />
      <Stepper label="Reps" value={e.reps} min={1} max={100} onChange={(v) => setEx(e.id, { reps: v })} />
    </div>
    <div className="mt-3 flex flex-wrap items-end gap-4">
      <div className="min-w-48 flex-1">
        <label htmlFor={`t-${e.id}`} className="text-xs font-semibold text-white/55">
          Instructions
        </label>
        <input id={`t-${e.id}`} value={e.note} maxLength={90} onChange={(ev) => setEx(e.id, { note: ev.target.value })} placeholder="Slow on the way down" className="fn-field" />
      </div>
      <div className="min-w-48 flex-1">
        <label htmlFor={`u-${e.id}`} className="text-xs font-semibold text-white/55">
          Note (optional)
        </label>
        <input id={`u-${e.id}`} value={e.userNote ?? ""} maxLength={120} onChange={(ev) => setEx(e.id, { userNote: ev.target.value })} placeholder="Your own reminder" className="fn-field" />
      </div>
      <div className="flex gap-4 text-sm font-semibold text-white/60">
        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="min-h-11 transition-colors hover:text-gold disabled:opacity-30">
          Move up
        </button>
        <button type="button" onClick={() => move(i, 1)} disabled={i === count - 1} className="min-h-11 transition-colors hover:text-gold disabled:opacity-30">
          Move down
        </button>
        <button type="button" onClick={() => removeEx(e.id)} className="min-h-11 transition-colors hover:text-orange-400">
          Remove
        </button>
      </div>
    </div>
  </li>
);

export default ExerciseRow;
