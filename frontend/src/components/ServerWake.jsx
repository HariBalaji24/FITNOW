import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

/* The free host puts the server to sleep when nobody has used it for a while, and the first
   request then takes up to a minute. Ping it as soon as the app opens (this also wakes it), and
   say so on screen if it has not answered after a couple of seconds. */
const ServerWake = () => {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let done = false;
    const timer = setTimeout(() => !done && setWaking(true), 2500);
    const ctrl = new AbortController();
    fetch(`${API}/health`, { signal: ctrl.signal })
      .catch(() => {})
      .finally(() => {
        done = true;
        clearTimeout(timer);
        setWaking(false);
      });
    return () => {
      done = true;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, []);

  if (!waking) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-4 z-[90] mx-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-gold/40 bg-navy px-4 py-3 text-sm text-white shadow-lg on-dark">
      <p className="font-bold text-gold">Waking up the server</p>
      <p className="mt-0.5 text-white/75">It sleeps when idle, so the first load can take up to a minute. Your data is safe.</p>
    </div>
  );
};

export default ServerWake;
