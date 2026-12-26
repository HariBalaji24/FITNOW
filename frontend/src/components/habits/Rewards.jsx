import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/* Drop a clip named after the badge id (e.g. ex100.mp4 or st7.webm) into assets/rewards
   and it plays in that badge's reveal instead of the animated medal. */
const clips = import.meta.glob("../../assets/rewards/*.{mp4,webm}", { eager: true, query: "?url", import: "default" });
const clipFor = (id) =>
  Object.entries(clips).find(([path]) => path.split("/").pop().replace(/\.\w+$/, "") === id)?.[1];

/* Each badge family gets its own emblem so they read differently at a glance. */
const GLYPH = {
  first: "M32 14l5 11 12 1.5-9 8 2.7 12L32 40l-10.7 6.5L24 34.5l-9-8L27 25z",
  ex: "M18 32h28M22 24v16M42 24v16M14 28v8M50 28v8",
  st: "M33.5 12c.5 6-3.5 9-6 13-2.5 3.5-4 6-4 10a10 10 0 0 0 20 0c0-4-2-7-4-9.5-.5 3-2 4.5-4 5.5 1-6.5 0-12-2-19z",
  wk: "M32 14a18 18 0 1 0 0 36 18 18 0 0 0 0-36zm0 8v11l7 4",
  sets: "M20 18h24v28H20zM26 26h12M26 33h12M26 40h7",
  checkin: "M16 34l11 11 21-24",
  photo: "M18 24h6l3-4h10l3 4h6v22H18zM32 40a6 6 0 1 0 0-12 6 6 0 0 0 0 12z",
};
const glyphFor = (id) => GLYPH[id.replace(/\d+$/, "")] ?? GLYPH.first;

const TIER = (need) =>
  need >= 100
    ? ["#ffe066", "#c6f432"]
    : need >= 14
      ? ["#7dd3fc", "#c6f432"]
      : need >= 7
        ? ["#f0abfc", "#c6f432"]
        : ["#c6f432", "#8fb81f"];

const SPARKS = [
  [24, 30, 0],
  [104, 40, 0.8],
  [96, 100, 1.5],
  [28, 96, 2.2],
];

export const Medal = ({ badge, size = 112 }) => {
  const reduce = useReducedMotion();
  const live = !reduce;
  const [a, b] = TIER(badge.need);
  const earned = badge.earned;
  const R = 44;
  const C = 2 * Math.PI * R;
  const gid = `g-${badge.id}`;

  return (
    <svg width={size} height={size} viewBox="0 0 128 128" role="img" aria-label={`${badge.title}, ${earned ? "earned" : "locked"}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={earned ? a : "#3a3a3a"} />
          <stop offset="1" stopColor={earned ? b : "#1c1c1c"} />
        </linearGradient>
        <clipPath id={`c-${badge.id}`}>
          <circle cx="64" cy="64" r="40" />
        </clipPath>
      </defs>

      {earned && live && (
        <>
          <motion.circle
            cx="64" cy="64" r="52" fill="none" stroke={a} strokeWidth="1.5" strokeDasharray="4 8"
            animate={{ rotate: 360 }} transition={{ duration: 18, ease: "linear", repeat: Infinity }}
            style={{ transformOrigin: "64px 64px" }}
          />
          <motion.circle
            cx="64" cy="64" r="46" fill="none" stroke={a} strokeWidth="2"
            animate={{ r: [46, 58], opacity: [0.6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
          />
        </>
      )}

      {!earned && (
        <>
          <circle cx="64" cy="64" r={R} fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="6" />
          <motion.circle
            cx="64" cy="64" r={R} fill="none" stroke="#c6f432" strokeWidth="6" strokeLinecap="round" strokeDasharray={C}
            initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - badge.have / badge.need) }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ rotate: -90, transformOrigin: "64px 64px" }}
          />
        </>
      )}

      <circle cx="64" cy="64" r="40" fill={`url(#${gid})`} />
      <circle cx="64" cy="64" r="40" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2" />

      <g transform="translate(32 32)" fill="none" stroke={earned ? "#050505" : "#8a8a8a"} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d={glyphFor(badge.id)}
          initial={earned && live ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, delay: 0.2 }}
        />
      </g>

      {earned && live && (
        <g clipPath={`url(#c-${badge.id})`}>
          <motion.rect
            x="-40" y="0" width="22" height="128" fill="#fff" opacity=".35" transform="skewX(-20)"
            animate={{ x: [-40, 170] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
          />
        </g>
      )}

      {earned && live &&
        SPARKS.map(([x, y, d]) => (
          <motion.path
            key={d}
            d={`M${x} ${y - 6}l1.8 4.2L${x + 6} ${y}l-4.2 1.8L${x} ${y + 6}l-1.8-4.2L${x - 6} ${y}l4.2-1.8z`}
            fill={a}
            animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }}
            transition={{ duration: 2.4, delay: d, repeat: Infinity }}
            style={{ transformOrigin: `${x}px ${y}px` }}
          />
        ))}

      {!earned && (
        <g transform="translate(52 88)">
          <rect x="0" y="6" width="24" height="16" rx="3" fill="#8a8a8a" />
          <path d="M5 6V3a7 7 0 0 1 14 0v3" fill="none" stroke="#8a8a8a" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
};

const Reveal = ({ badge, onClose }) => {
  const ref = useRef(null);
  const clip = badge.earned ? clipFor(badge.id) : null;

  useEffect(() => {
    ref.current?.focus();
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
    >
      <motion.div
        ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={badge.title}
        initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        className="on-dark w-full max-w-sm overflow-hidden rounded-3xl border border-gold/40 bg-navy text-center outline-none"
      >
        <div className="relative flex h-64 items-center justify-center bg-[radial-gradient(circle_at_50%_55%,rgba(198,244,50,.22),transparent_65%)]">
          {clip ? (
            <video src={clip} autoPlay loop muted playsInline className="h-full w-full object-cover" />
          ) : (
            <Medal badge={badge} size={200} />
          )}
        </div>
        <div className="p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-gold">{badge.earned ? "Reward earned" : "Locked"}</p>
          <h3 className="mt-1 font-display text-4xl font-black uppercase leading-none">{badge.title}</h3>
          <p className="mt-2 text-white/70">{badge.desc}</p>
          {!badge.earned && (
            <p className="mt-3 font-display text-2xl font-extrabold">
              {badge.have} / {badge.need}
            </p>
          )}
          <button onClick={onClose} className="mt-5 rounded-md border border-white/30 px-5 py-2.5 text-sm font-bold uppercase tracking-wider hover:border-gold hover:text-gold">
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* Badge grid. Earned badges are animated medals; tapping any badge opens its reveal. */
const Rewards = ({ badges, heading = true, columns = "md:grid-cols-3 lg:grid-cols-5" }) => {
  const [open, setOpen] = useState(null);
  const earned = badges.filter((b) => b.earned).length;

  return (
    <section className={heading ? "mt-12" : ""} aria-label="Badges">
      {heading && (
        <h2 id="badges-h" className="font-display text-4xl font-black uppercase leading-none">
          Rewards{" "}
          <span className="text-white/45">
            {earned} / {badges.length}
          </span>
        </h2>
      )}
      <ul className={`${heading ? "mt-5" : ""} grid grid-cols-2 gap-3 ${columns}`}>
        {badges.map((b) => (
          <li key={b.id}>
            <button
              onClick={() => setOpen(b)}
              className={`on-dark flex h-full w-full flex-col items-center rounded-2xl border p-4 text-center transition duration-300 hover:-translate-y-0.5 ${
                b.earned ? "border-gold/70 bg-navy hover:border-gold" : "border-white/10 bg-navy/60 hover:border-white/30"
              }`}
            >
              <Medal badge={b} size={104} />
              <span className={`mt-2 font-display text-2xl font-extrabold uppercase leading-tight ${b.earned ? "text-gold" : "text-white/70"}`}>
                {b.title}
              </span>
              <span className="mt-1 text-xs text-white/65">{b.desc}</span>
              <span className="mt-2 text-xs font-bold uppercase tracking-wider">{b.earned ? "Earned" : `${b.have} / ${b.need}`}</span>
            </button>
          </li>
        ))}
      </ul>
      <AnimatePresence>{open && <Reveal badge={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
};

export default Rewards;
