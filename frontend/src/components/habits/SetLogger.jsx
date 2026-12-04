import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const MAX_WEIGHT = 500;
const MAX_REPS = 1000;

const fmtSet = (s) => `${s.weight > 0 ? `${s.weight} kg` : "Bodyweight"} × ${s.reps}`;

/* Set-by-set log for one exercise.
   `info` is { today, last, best } from the server; `onChange` refreshes it. */
const SetLogger = ({ exercise, day, defaultReps, plannedSets, markedDone, info, ctx, onChange, onSetLogged, locked = false }) => {
  const { id, token, url } = ctx;
  const headers = { Authorization: `Bearer ${token}` };
  const today = info?.today ?? [];
  const last = info?.last;
  const best = info?.best;

  const filled = markedDone && today.length === 0 ? plannedSets || 0 : today.length;
  const total = Math.min(Math.max(plannedSets || 0, today.length), 12);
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

  /* Tapping the next set logs it with the planned reps and last weight; tapping a finished set takes it back. */
  const tapSet = async (i) => {
    if (busy) return;
    if (i < today.length) return remove(today[i].id);
    if (locked) return setError("Start the session timer at the top first, then log your sets.");
    const r = Number(reps || defaultReps || hint?.reps);
    const w = Number(weight || hint?.weight || 0);
    if (!Number.isInteger(r) || r < 1) {
      setOpen(true);
      return setError("Enter the reps for this set.");
    }
    setError("");
    setBusy(true);
    try {
      const res = await axios.post(`${url}/sets/${id}`, { exercise, day, reps: r, weight: w }, { headers });
      if (res.data.isPr) toast.success(`New record: ${res.data.weight} kg`, { icon: "🏆", duration: 3500 });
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
    <div>
      {total > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`${filled} of ${plannedSets || total} sets complete. Tap a set to log or undo it.`}>
          {Array.from({ length: total }, (_, i) => {
            const isLogged = i < filled;
            const isNext = !isLogged && i === filled;
            const real = i < today.length;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={busy || (isLogged && !real) || (!isLogged && !isNext)}
                  onClick={() => tapSet(i)}
                  aria-pressed={isLogged}
                  title={real ? `Set ${i + 1}: ${fmtSet(today[i])}. Tap to undo` : isNext ? "Tap to log this set" : undefined}
                  className={`flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all duration-200 active:scale-95 ${
                    isLogged
                      ? "border-gold bg-gold text-ink"
                      : isNext
                        ? "border-gold/70 bg-gold/10 text-gold hover:bg-gold/25"
                        : "border-white/15 text-white/40"
                  }`}
                >
                  {isLogged && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7" />
                    </svg>
                  )}
                  Set {i + 1}
                  {real && <span className="font-semibold opacity-75">· {today[i].reps}{today[i].weight > 0 ? ` × ${today[i].weight} kg` : ""}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button
          onClick={() => {
            setOpen((o) => !o);
            if (!open && hint) {
              setWeight(hint.weight > 0 ? String(hint.weight) : "");
              setReps(String(hint.reps));
            }
          }}
          aria-expanded={open}
          className={`min-h-9 text-sm font-semibold underline-offset-4 hover:underline ${open ? "text-white/70" : "text-gold"}`}
        >
          {open ? "Close" : "Log with weight or reps"}
        </button>
        {plannedSets > 0 && (
          <p className="text-xs font-semibold text-white/60" role="status">
            {Math.min(filled, plannedSets)} of {plannedSets} sets complete
          </p>
        )}
      </div>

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

      {error && !open && (
        <p role="alert" className="mt-1 text-sm font-semibold text-orange-400">
          {error}
        </p>
      )}

      {open && (
        <form onSubmit={add} noValidate className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block flex-1 text-xs font-bold uppercase tracking-wider text-white/60">
            Weight or band (kg)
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
