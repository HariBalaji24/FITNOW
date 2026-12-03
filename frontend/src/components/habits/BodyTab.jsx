import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { Btn } from "../ui";

const FIELDS = [
  { key: "weight", label: "Weight", unit: "kg", min: 20, max: 400 },
  { key: "waist", label: "Waist", unit: "cm", min: 20, max: 300 },
  { key: "chest", label: "Chest", unit: "cm", min: 20, max: 300 },
  { key: "hips", label: "Hips", unit: "cm", min: 20, max: 300 },
];

const short = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* Dependency-free line chart. Needs two or more points to draw a line. */
const LineChart = ({ points, unit, label }) => {
  const W = 640;
  const H = 220;
  const pad = { l: 44, r: 16, t: 16, b: 30 };
  const vals = points.map((p) => p.v);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  lo -= span * 0.1;
  hi += span * 0.1;
  const x = (i) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.v - first.v;

  return (
    <figure className="on-dark rounded-2xl border border-white/10 bg-navy p-5">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="text-xs font-bold uppercase tracking-wider text-white/60">{label}</span>
        <span className="font-display text-3xl font-extrabold">
          {last.v} {unit}
          {points.length > 1 && (
            <span className="ml-2 text-base font-semibold text-gold">
              {change > 0 ? "+" : ""}
              {Math.round(change * 10) / 10}
            </span>
          )}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`${label} over time, from ${first.v} to ${last.v} ${unit}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity="0.12" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.55">
              {Math.round(t * 10) / 10}
            </text>
          </g>
        ))}
        {points.length > 1 && <path d={path} fill="none" stroke="var(--color-gold)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((p, i) => (
          <circle key={p.on} cx={x(i)} cy={y(p.v)} r="4.5" fill="var(--color-gold)">
            <title>{`${short(p.on)}: ${p.v} ${unit}`}</title>
          </circle>
        ))}
        <text x={pad.l} y={H - 8} fontSize="11" fill="currentColor" fillOpacity="0.55">{short(first.on)}</text>
        {points.length > 1 && (
          <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.55">{short(last.on)}</text>
        )}
      </svg>
    </figure>
  );
};

const BodyTab = () => {
  const { id, token, url, refreshStreak } = useContext(Context);
  const headers = { Authorization: `Bearer ${token}` };
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ weight: "", waist: "", chest: "", hips: "" });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({}); // field key (or "form") -> message

  const load = useCallback(async () => {
    try {
      const r = await axios.get(`${url}/metrics/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setRows(r.data);
    } catch {
      setRows([]);
    }
  }, [id, token, url]);

  useEffect(() => {
    if (id) load();
  }, [id, load]);

  const save = async (e) => {
    e.preventDefault();
    const found = {};
    for (const f of FIELDS) {
      const raw = String(form[f.key]).trim();
      if (raw === "") continue;
      const v = Number(raw);
      if (!Number.isFinite(v) || v < f.min || v > f.max) found[f.key] = `${f.label} must be between ${f.min} and ${f.max} ${f.unit}.`;
    }
    if (!Object.keys(found).length && FIELDS.every((f) => String(form[f.key]).trim() === "")) found.form = "Enter at least one measurement.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await axios.post(`${url}/metrics/${id}`, form, { headers });
      setForm({ weight: "", waist: "", chest: "", hips: "" });
      toast.success("Saved");
      await load();
      refreshStreak();
    } catch (err) {
      setErrors({ form: err.response?.data?.message || "Could not save. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (itemId) => {
    try {
      await axios.delete(`${url}/metrics/${id}/${itemId}`, { headers });
      load();
    } catch {
      toast.error("Could not delete");
    }
  };

  const series = (key) => (rows || []).filter((r) => r[key] != null).map((r) => ({ on: r.on, v: Number(r[key]) }));

  return (
    <div>
      <form onSubmit={save} noValidate className="on-dark rounded-2xl border border-white/10 bg-navy p-6">
        <h2 className="font-display text-4xl font-black uppercase leading-none">Log today</h2>
        <p className="mt-2 text-sm text-white/65">Fill in what you measured. Saving again today updates the same entry.</p>
        <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
          {FIELDS.map((f) => (
            <label key={f.key} className="block text-xs font-bold uppercase tracking-wider text-white/60">
              {f.label} ({f.unit})
              <input
                className="fn-field mt-1"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={f.min}
                max={f.max}
                value={form[f.key]}
                aria-invalid={!!errors[f.key]}
                aria-describedby={errors[f.key] ? `err-${f.key}` : undefined}
                onChange={(e) => {
                  setForm({ ...form, [f.key]: e.target.value });
                  setErrors({});
                }}
              />
              {errors[f.key] && (
                <span id={`err-${f.key}`} role="alert" className="mt-1 block text-xs font-semibold normal-case tracking-normal text-orange-400">
                  {errors[f.key]}
                </span>
              )}
            </label>
          ))}
        </div>
        {errors.form && (
          <p role="alert" className="mt-4 text-sm font-semibold text-orange-400">
            {errors.form}
          </p>
        )}
        <Btn type="submit" disabled={saving} className="mt-6">
          {saving ? "Saving" : "Save"}
        </Btn>
      </form>

      {rows && rows.length === 0 && (
        <p className="mt-8 max-w-lg text-white/70">No entries yet. Log your weight once a week and the chart builds itself.</p>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            {FIELDS.map((f) => {
              const pts = series(f.key);
              return pts.length ? <LineChart key={f.key} points={pts} unit={f.unit} label={f.label} /> : null;
            })}
          </div>

          <h3 className="mt-10 font-display text-3xl font-black uppercase">History</h3>
          <div className="on-dark relative mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-navy">
            <table className="w-full min-w-[30rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-white/55">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className="px-3 py-3">{f.label}</th>
                  ))}
                  <th className="px-3 py-3"><span className="sr-only">Delete</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {[...rows].reverse().map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-semibold">{short(r.on)}</td>
                    {FIELDS.map((f) => (
                      <td key={f.key} className="px-3 py-3">{r[f.key] ?? "–"}</td>
                    ))}
                    <td className="px-3 py-3 text-right">
                      <button onClick={() => remove(r.id)} className="inline-flex min-h-11 min-w-11 items-center justify-center text-xs font-bold uppercase tracking-wider text-white/55 hover:text-gold" aria-label={`Delete entry from ${short(r.on)}`}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default BodyTab;
