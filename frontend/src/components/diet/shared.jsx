import { useContext, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";

export const SLOTS = ["breakfast", "lunch", "snack", "dinner"];
export const SLOT_LABEL = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", dinner: "Dinner" };
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* The Diet page's own toasts: a dark card with a coloured edge, at the bottom so it never covers the navbar. */
const toastBase = {
  position: "bottom-center",
  duration: 2600,
  style: {
    background: "#111111",
    color: "#ffffff",
    fontWeight: 600,
    fontSize: "0.95rem",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    padding: "12px 16px",
    maxWidth: "min(92vw, 28rem)",
  },
};
const edge = (c) => ({ ...toastBase.style, borderLeft: `5px solid ${c}` });
export const notify = {
  success: (msg) => toast.success(msg, { ...toastBase, style: edge("#c6f432"), iconTheme: { primary: "#c6f432", secondary: "#050505" } }),
  error: (msg) => toast.error(msg, { ...toastBase, duration: 4000, style: edge("#ff6b5e"), iconTheme: { primary: "#ff6b5e", secondary: "#050505" } }),
};

export const errorText = (err, fallback = "Something went wrong") => err?.response?.data?.message || fallback;

/* The two API calls every tab makes. The sign-in token is added by the axios interceptor. */
export function useDietApi() {
  const { url, token } = useContext(Context);
  return {
    url,
    token,
    get: (path, params) => axios.get(`${url}/diet${path}`, { params }).then((r) => r.data),
    post: (path, body) => axios.post(`${url}/diet${path}`, body).then((r) => r.data),
    put: (path, body) => axios.put(`${url}/diet${path}`, body).then((r) => r.data),
    patch: (path, body) => axios.patch(`${url}/diet${path}`, body).then((r) => r.data),
    del: (path) => axios.delete(`${url}/diet${path}`).then((r) => r.data),
  };
}

export const useFoods = () => {
  const api = useDietApi();
  return useQuery({ queryKey: ["dietFoods"], enabled: !!api.token, staleTime: 10 * 60 * 1000, queryFn: () => api.get("/foods") });
};

export const usePrefs = () => {
  const api = useDietApi();
  return useQuery({ queryKey: ["dietPrefs"], enabled: !!api.token, queryFn: () => api.get("/preferences") });
};

/* Runs an action, shows a plain error if it fails, and never throws into the page. */
export async function attempt(fn, fallback) {
  try {
    return await fn();
  } catch (err) {
    notify.error(errorText(err, fallback));
    return null;
  }
}

/* A bottom sheet on a phone, a centred panel on a larger screen. Esc and the backdrop close it. */
export const Sheet = ({ title, onClose, children, wide = false }) => {
  const panel = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`on-dark max-h-[92svh] w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-xl"} overflow-y-auto rounded-t-2xl border border-white/10 bg-navy p-6 outline-none sm:rounded-2xl sm:p-8`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="font-display text-3xl font-extrabold uppercase leading-none sm:text-4xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-2xl leading-none text-white/60 hover:text-gold">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

/* Small pill buttons used for choices everywhere on this page. */
export const Choice = ({ on, onClick, children, role = "radio", className = "", ...rest }) => (
  <button
    type="button"
    role={role}
    aria-checked={on}
    {...rest}
    onClick={onClick}
    className={`min-h-11 rounded-lg border px-4 py-2.5 text-left text-sm font-semibold transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 ${
      on ? "border-gold bg-gold text-ink" : "border-white/20 bg-white/[0.04] text-white hover:border-gold/70"
    } ${className}`}
  >
    {children}
  </button>
);

/* The quiet buttons under a meal. */
export const Ghost = ({ children, className = "", ...rest }) => (
  <button type="button" className={`min-h-11 rounded-md px-3 py-2 text-sm font-bold text-white/75 underline-offset-4 transition hover:text-gold hover:underline disabled:opacity-50 ${className}`} {...rest}>
    {children}
  </button>
);

export const Tag = ({ children, tone = "plain" }) => (
  <span
    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
      tone === "gold" ? "bg-gold/15 text-gold" : tone === "warn" ? "bg-white/10 text-white/80" : "bg-white/[0.07] text-white/65"
    }`}
  >
    {children}
  </span>
);

/* A flat card. With `image`, a photo strip sits across the top and the optional `title` is set over it. */
export const Card = ({ children, className = "", image, title, pad = "p-4 sm:p-5" }) => (
  <section className={`on-dark overflow-hidden rounded-2xl border border-white/10 bg-navy ${image ? "" : pad} ${className}`}>
    {image && (
      <div className="relative h-20 sm:h-24">
        <img src={image} alt="" width={640} height={160} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/40 to-transparent" />
        {title && <h3 className="absolute inset-x-4 bottom-2 font-display text-2xl font-extrabold uppercase leading-none text-white sm:inset-x-5">{title}</h3>}
      </div>
    )}
    {image ? <div className={pad}>{children}</div> : children}
  </section>
);

/* What an item in a meal is, in the three groups from the brief. */
export const itemTag = (i) => {
  if (i.type === "included") return <Tag tone="gold">Included</Tag>;
  if (i.type === "cheap_addition") return <Tag>Cheap addition</Tag>;
  if (i.type === "optional_upgrade") return <Tag tone="warn">Optional upgrade</Tag>;
  if (i.type === "logged") return <Tag>You logged</Tag>;
  return null;
};

export const Note = ({ children }) => <p className="text-sm text-white/60">{children}</p>;
