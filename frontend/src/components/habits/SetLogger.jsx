import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const MAX_WEIGHT = 500;
const MAX_REPS = 1000;

const fmtSet = (s) => `${s.weight > 0 ? `${s.weight} kg` : "Bodyweight"} × ${s.reps}`;

/* Set-by-set log for one exercise.
   `info` is { today, last, best } from the server; `onChange` refreshes it. */
const SetLogger = ({ exercise, day, defaultReps, info, ctx, onChange, onSetLogged, locked = false }) => {
  const { id, token, url } = ctx;
  const headers = { Authorization: `Bearer ${token}` };
  const today = info?.today ?? [];
  const last = info?.last;
  const best = info?.best;

  const [open, setOpen] = useState(false);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState(defaultReps ? String(defaultReps) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Start from last session's matching set so progressive overload is one tap
  const hint = last?.sets?.[Math.min(today.length, last.sets.length - 1)];

  const add = async (e) => {
    e.preventDefault();
    if (locked) return setError("Start the session timer at the top first, then log your sets.");
    // Weight is optional (bands and bodyweight moves), but when given it must make sense
    const w = weight.trim() === "" ? 0 : Number(weight);
    const n = Number(reps);
    if (!Number.isFinite(w) || w < 0 || w > MAX_WEIGHT) return setError(`Weight must be between 0 and ${MAX_WEIGHT} kg. Leave it empty for bodyweight or bands.`);
    if (!Number.isInteger(n) || n < 1 || n > MAX_REPS) return setError(`Reps must be a whole number from 1 to ${MAX_REPS}.`);
    setError("");
    setBusy(true);
    try {
      const r = await axios.post(`${url}/sets/${id}`, { exercise, day, reps: n, weight: w }, { headers });
      if (r.data.isPr) toast.success(`New record: ${r.data.weight} kg`, { icon: "🏆", duration: 3500 });
      const fresh = await onChange();
      onSetLogged?.(fresh);
    } catch (err) {
      setError(err.response?.data?.message || "Could not save that set. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (setId) => {
    try {
      await axios.delete(`${url}/sets/${id}/${setId}`, { headers });
      onChange();
    } catch {
      toast.error("Could not delete that set");
    }
  };

  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open && hint) {
            setWeight(hint.weight > 0 ? String(hint.weight) : "");
            setReps(String(hint.reps));
          }
        }}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between text-left text-sm font-bold uppercase tracking-wider hover:text-gold"
      >
        <span>
          Log sets{today.length > 0 && <span className="ml-2 text-gold">{today.length} done</span>}
        </span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>

      {(open || today.length > 0) && (last || best) && (
        <p className="mt-2 text-xs text-white/60">
          {last && (
            <span className="block">
              Last time: {last.sets.map(fmtSet).join(", ")}
            </span>
          )}
          {best && best.weight > 0 && <span className="block">Best: {best.weight} kg × {best.reps}</span>}
        </p>
      )}

      {today.length > 0 && (
        <ol className="mt-3 space-y-1.5 text-sm">
          {today.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-1.5">
              <span>
                Set {s.set_no} · {fmtSet(s)}
              </span>
              <button onClick={() => remove(s.id)} aria-label={`Delete set ${s.set_no}`} className="flex min-h-11 min-w-11 items-center justify-center text-white/50 hover:text-gold">
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}

      {open && (
        <form onSubmit={add} noValidate className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block flex-1 text-xs font-bold uppercase tracking-wider text-white/60">
            Weight (kg)
            <input
              className="fn-field mt-1"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              placeholder="Optional"
              value={weight}
              aria-invalid={!!error}
              onChange={(e) => {
                setWeight(e.target.value);
                setError("");
              }}
            />
          </label>
          <label className="block flex-1 text-xs font-bold uppercase tracking-wider text-white/60">
            Reps
            <input className="fn-field mt-1" type="number" inputMode="numeric" min="1" value={reps} onChange={(e) => { setReps(e.target.value); setError(""); }} />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-gold px-4 py-3 text-sm font-bold uppercase tracking-wider text-ink hover:bg-white disabled:opacity-50"
          >
            Add set
          </button>
          {error && (
            <p role="alert" className="basis-full text-sm font-semibold text-orange-400">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
};

export default SetLogger;
