import { motion } from "framer-motion";
import { EASE } from "../ui";

/* Small dependency-free charts. Each carries a text description for screen readers. */

const GOLD = "#c6f432";
export const GREENS = ["#c6f432", "#8fb81f", "#5c7a12", "#e3fb9c", "#3f550c"];

/* Concentric progress rings. rings: [{ value, max, color }] outermost first. */
export const Rings = ({ rings, label, size = 190 }) => {
  const stroke = 10;
  const gap = 5;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label} className="-rotate-90">
      {rings.map((r, i) => {
        const radius = 54 - i * (stroke + gap);
        const C = 2 * Math.PI * radius;
        const pct = Math.max(0, Math.min(1, r.max > 0 ? r.value / r.max : 0));
        return (
          <g key={r.label}>
            <circle cx="60" cy="60" r={radius} fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth={stroke} />
            <motion.circle
              cx="60" cy="60" r={radius} fill="none" stroke={r.color || GOLD} strokeWidth={stroke} strokeLinecap="round"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - pct) }}
              transition={{ duration: 1.3, ease: EASE, delay: 0.15 + i * 0.12 }}
            />
          </g>
        );
      })}
    </svg>
  );
};

/* Ring with a number inside, for one value. parts: [{ label, value, color }] */
export const Donut = ({ parts, center, sub, label, size = 170 }) => {
  const total = parts.reduce((n, p) => n + p.value, 0) || 1;
  const R = 46;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label} className="-rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="16" />
        {parts.map((p, i) => {
          const len = (p.value / total) * C;
          const el = (
            <motion.circle
              key={p.label} cx="60" cy="60" r={R} fill="none" stroke={p.color} strokeWidth="16"
              strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-acc}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.1 + i * 0.1 }}
            />
          );
          acc += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-4xl font-black leading-none">{center}</span>
        {sub && <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-white/55">{sub}</span>}
      </div>
    </div>
  );
};

/* Vertical bars. data: [{ label, value, highlight }] */
export const Bars = ({ data, unit = "", label, height = 150 }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={label}>
      <div className="flex items-end gap-2.5" style={{ height }}>
        {data.map((d, i) => (
          <div key={d.label + i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-[11px] font-bold text-white/60">{d.value > 0 ? d.value : ""}</span>
            <motion.span
              className={`w-full rounded-md ${d.highlight ? "bg-gold" : d.value > 0 ? "bg-gradient-to-t from-[#5c7a12] to-[#a8d62a]" : "bg-white/10"}`}
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(d.value > 0 ? 8 : 4, (d.value / max) * 100)}%` }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.05 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2.5">
        {data.map((d, i) => (
          <span key={d.label + i} className={`flex-1 text-center text-[11px] font-semibold ${d.highlight ? "text-gold" : "text-white/50"}`}>
            {d.label}
          </span>
        ))}
      </div>
      <span className="sr-only">{unit}</span>
    </div>
  );
};

/* Filled line chart. points: [{ v }]. Needs two or more points. */
export const Spark = ({ points, label, height = 110 }) => {
  const W = 320;
  const H = height;
  const vals = points.map((p) => p.v);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.15;
  lo -= pad; hi += pad;
  const x = (i) => 6 + (i / (points.length - 1)) * (W - 12);
  const y = (v) => 6 + (1 - (v - lo) / (hi - lo)) * (H - 12);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${H} L${x(0)},${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label} preserveAspectRatio="none">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.3" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((t) => (
        <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="#fff" strokeOpacity="0.07" />
      ))}
      <path d={area} fill="url(#spark-fill)" />
      <motion.path
        d={line} fill="none" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: EASE }}
      />
      <circle cx={x(points.length - 1)} cy={y(vals[vals.length - 1])} r="4.5" fill={GOLD} />
    </svg>
  );
};
