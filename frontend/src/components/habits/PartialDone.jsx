import { useState } from "react";
import axios from "axios";

/* "Partially done": ask how many sets and reps were completed, log them, and let the exercise count. */
const PartialDone = ({ exercise, day, plannedSets, plannedReps, ctx, locked, onSaved }) => {
  const { id, token, url } = ctx;
  const [open, setOpen] = useState(false);
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => { setOpen(false); setError(""); };

  const save = async (e) => {
    e.preventDefault();
    if (locked) return setError("Start the session timer at the top first.");
    const n = Number(sets);
    const r = Number(reps);
    const w = weight.trim() === "" ? 0 : Number(weight);
    if (!Number.isInteger(n) || n < 1 || n > 20) return setError("Enter how many sets you finished, from 1 to 20.");
    if (!Number.isInteger(r) || r < 1 || r > 1000) return setError("Enter the reps you managed per set, from 1 to 1000.");
    if (!Number.isFinite(w) || w < 0 || w > 500) return setError("Weight must be between 0 and 500 kg. Leave it empty for bodyweight.");
    setError("");
    setBusy(true);
    try {
      for (let i = 0; i < n; i += 1) {
        // one at a time so the set numbers come out in order
        await axios.post(`${url}/sets/${id}`, { exercise, day, reps: r, weight: w }, { headers: { Authorization: `Bearer ${token}` } });
      }
      await onSaved();
      setSets(""); setReps(""); setWeight("");
      setOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save that. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button" onClick={() => setOpen(true)}
        className="mt-4 min-h-11 rounded-md border border-gold/60 px-4 text-sm font-bold uppercase tracking-wider text-gold transition-colors hover:bg-gold hover:text-ink"
      >
        Partially done
      </button>
    );
  }

  return (
    <form onSubmit={save} noValidate className="mt-4 rounded-xl border border-gold/50 bg-gold/5 p-4">
      <p className="font-semibold">How much did you finish?</p>
      <p className="text-xs text-white/60">
        Planned {plannedSets && plannedReps ? `${plannedSets} sets × ${plannedReps} reps` : "this exercise"}. Whatever you did still counts.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="block w-24 text-xs font-bold uppercase tracking-wider text-white/60">
          Sets done
          <input className="fn-field mt-1" type="number" inputMode="numeric" min="1" max="20" value={sets} autoFocus onChange={(e) => { setSets(e.target.value); setError(""); }} />
        </label>
        <label className="block w-28 text-xs font-bold uppercase tracking-wider text-white/60">
          Reps per set
          <input className="fn-field mt-1" type="number" inputMode="numeric" min="1" value={reps} onChange={(e) => { setReps(e.target.value); setError(""); }} />
        </label>
        <label className="block w-28 text-xs font-bold uppercase tracking-wider text-white/60">
          Kg (optional)
          <input className="fn-field mt-1" type="number" inputMode="decimal" step="0.5" min="0" value={weight} onChange={(e) => { setWeight(e.target.value); setError(""); }} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="min-h-11 rounded-md bg-gold px-5 text-sm font-bold uppercase tracking-wider text-ink disabled:opacity-50">
          {busy ? "Saving" : "Save"}
        </button>
        <button type="button" onClick={close} className="min-h-11 px-2 text-sm font-semibold text-white/70 hover:text-white">Cancel</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-orange-400">{error}</p>}
    </form>
  );
};

export default PartialDone;
