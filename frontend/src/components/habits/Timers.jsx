import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const clock = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

/* Short double beep plus a buzz on phones. Silent if the browser blocks audio. */
function alertEnd() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.25].forEach((at) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.18, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.2);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {
    /* audio is a nice-to-have */
  }
}

/* Timers survive leaving the page: their state is kept in localStorage under `key`, as wall-clock times,
   so they are right again when the person comes back (or reloads). Without a key nothing is stored. */
const load = (key) => {
  if (!key) return null;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const save = (key, value) => {
  if (!key) return;
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage can be full or blocked; the timer still works for this visit */
  }
};
export const useStored = (key, initial) => {
  const [v, setV] = useState(() => load(key) ?? initial);
  // the key can arrive after the first render (the user id loads late): pick up what was stored for it
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setV(load(key) ?? initial);
  }
  const set = useCallback(
    (next) => {
      setV((prev) => {
        const val = typeof next === "function" ? next(prev) : next;
        save(key, val);
        return val;
      });
    },
    [key]
  );
  return [v, set];
};

/* Counts down from `seconds`. Uses the wall clock so it stays right when the tab is in the background. */
export function useRestTimer(defaultSeconds = 90, key) {
  const [saved, setSaved] = useStored(key, { length: defaultSeconds, endsAt: null });
  const length = saved.length;
  // a countdown that ran out while the person was away is dropped quietly
  const endsAt = saved.endsAt && saved.endsAt > Date.now() ? saved.endsAt : null;
  const setLength = useCallback((n) => setSaved((p) => ({ ...p, length: n })), [setSaved]);
  const setEndsAt = useCallback((t) => setSaved((p) => ({ ...p, endsAt: t })), [setSaved]);
  const [left, setLeft] = useState(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0));
  const finished = useRef(false);

  const start = useCallback(
    (sec) => {
      finished.current = false;
      const s = sec ?? length;
      setEndsAt(Date.now() + s * 1000);
      setLeft(s);
    },
    [length, setEndsAt]
  );
  const stop = useCallback(() => setEndsAt(null), [setEndsAt]);

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0 && !finished.current) {
        finished.current = true;
        alertEnd();
        setEndsAt(null);
      }
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [endsAt, setEndsAt]);

  return { length, setLength, running: endsAt !== null, left, start, stop };
}

/* Floating rest timer, pinned to the bottom of the screen while it runs. */
export const RestBar = ({ timer, tip }) => {
  if (!timer.running) return null;
  return createPortal(
    <div
      role="timer"
      aria-label="Rest timer"
      className="on-dark fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-lg flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-gold bg-navy px-5 py-3 shadow-2xl"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-white/60">Rest</p>
        <p className="font-display text-5xl font-black leading-none text-gold" aria-live="off">
          {clock(timer.left)}
        </p>
      </div>
      <div className="flex gap-2">
        <button onClick={() => timer.start(timer.left + 15)} className="min-h-11 min-w-11 rounded-md border border-white/30 px-3 py-2 text-sm font-bold hover:border-gold hover:text-gold">
          +15s
        </button>
        <button onClick={timer.stop} className="min-h-11 min-w-11 rounded-md bg-gold px-4 py-2 text-sm font-bold uppercase tracking-wider text-ink">
          Skip
        </button>
      </div>
      {tip && <p className="basis-full border-t border-white/10 pt-2 text-sm text-white/75"><span className="font-bold text-gold">Tip · </span>{tip}</p>}
    </div>,
    document.body
  );
};

const REST_CHOICES = [45, 60, 90, 120, 180];

/* The session stopwatch. Lives in the page so the rest of the screen can react to it:
   `active` turns true once the person has pressed Start, and it freezes when the workout is finished. */
export function useSessionClock(finished = false, key) {
  const [saved, setSaved] = useStored(key, { startedAt: null, elapsedBefore: 0 });
  const { startedAt, elapsedBefore } = saved;
  const setStartedAt = (t) => setSaved((p) => ({ ...p, startedAt: t }));
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (startedAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [startedAt]);

  const elapsed = elapsedBefore + (startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0);

  // The workout is over (everything ticked, or finished early): freeze the stopwatch where it is.
  const [wasFinished, setWasFinished] = useState(false);
  if (finished !== wasFinished) {
    setWasFinished(finished);
    if (finished && startedAt) setSaved({ startedAt: null, elapsedBefore: elapsed });
  }

  const toggle = () => {
    if (startedAt) {
      setSaved({ startedAt: null, elapsedBefore: elapsed });
    } else {
      setNow(Date.now());
      setStartedAt(Date.now());
    }
  };
  const start = () => {
    if (!startedAt) toggle();
  };
  const reset = () => {
    setNow(Date.now());
    setSaved({ startedAt: startedAt ? Date.now() : null, elapsedBefore: 0 });
  };

  return { elapsed, running: startedAt !== null, active: elapsed > 0 || startedAt !== null, toggle, start, reset };
}

/* Session stopwatch plus the rest length picker. */
export const SessionBar = ({ timer, session, finished = false }) => {
  const { elapsed, running, toggle, reset } = session;

  return (
    <div className="on-dark mb-10 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-white/10 bg-navy p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="basis-full">
          <p className="text-xs font-bold uppercase tracking-wider text-white/60">Session</p>
          <p className="font-display text-5xl font-black leading-none tabular-nums" role="timer" aria-live="off">
            {clock(elapsed)}
          </p>
        </div>
        {finished ? (
          <span className="rounded-md border border-gold px-4 py-2 text-sm font-bold uppercase tracking-wider text-gold">Finished</span>
        ) : (
          <button onClick={toggle} className="min-h-11 w-24 rounded-md bg-gold px-4 py-2 text-sm font-bold uppercase tracking-wider text-ink">
            {running ? "Pause" : elapsed ? "Resume" : "Start"}
          </button>
        )}
        <button
          onClick={reset} disabled={elapsed === 0} aria-label="Reset the session timer"
          className="min-h-11 rounded-md border border-white/30 px-3 py-2 text-sm font-bold uppercase tracking-wider hover:border-gold hover:text-gold disabled:opacity-30 disabled:hover:border-white/30 disabled:hover:text-inherit"
        >
          Reset
        </button>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-white/60" id="rest-len">Rest between sets</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="rest-len">
          {REST_CHOICES.map((s) => (
            <button
              key={s}
              role="radio"
              aria-checked={timer.length === s}
              onClick={() => timer.setLength(s)}
              className={`min-h-11 min-w-11 rounded-md border px-3 py-1.5 text-sm font-bold ${
                timer.length === s ? "border-gold bg-gold text-ink" : "border-white/30 hover:border-gold hover:text-gold"
              }`}
            >
              {s >= 60 ? `${s / 60 >= 1 && s % 60 === 0 ? s / 60 : (s / 60).toFixed(1)}m` : `${s}s`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
