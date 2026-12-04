import { useContext, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Context } from "../../context/context";
import { Btn } from "../ui";
import Card from "./Card";
import { LineChart, HBars } from "./charts";

const DAY = 86400000;
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const isRecent = (iso) => Date.now() - Date.parse(`${iso}T00:00:00Z`) < 30 * DAY;

/* Tracks the maximum: the heaviest lift and estimated one-rep max per exercise, and how each has climbed. */
const Strength = () => {
  const { id, url } = useContext(Context);
  const [pick, setPick] = useState(null);

  const { data } = useQuery({
    queryKey: ["strength", id],
    enabled: !!id,
    staleTime: 60 * 1000,
    queryFn: async () => {
      try {
        return (await axios.get(`${url}/strength/${id}`)).data;
      } catch {
        return { exercises: [] };
      }
    },
  });

  const list = useMemo(() => data?.exercises ?? [], [data]);
  const current = list.find((e) => e.name === pick) ?? list[0];

  const stats = useMemo(() => {
    const loaded = list.filter((e) => e.loaded);
    const heaviest = loaded.reduce((b, e) => (!b || e.best.weight > b.best.weight ? e : b), null);
    const strongest = loaded.reduce((b, e) => {
      const v = Math.max(...e.series.map((p) => p.e1rm));
      return !b || v > b.v ? { name: e.name, v } : b;
    }, null);
    return { heaviest, strongest, recent: list.filter((e) => isRecent(e.best.on)).length };
  }, [list]);

  if (!data) return null;

  if (list.length === 0) {
    return (
      <Card title="Strength" className="lg:col-span-12" delay={0.1}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-lg text-sm leading-relaxed text-white/70">Log sets with weight and reps on a workout day. Your maximum for every exercise is charted here, with an estimated one-rep max.</p>
          <Btn to="/app/workouts" variant="line" className="!px-4 !py-2.5">Open workouts</Btn>
        </div>
      </Card>
    );
  }

  const unit = current.loaded ? " kg" : "";
  const field = current.loaded ? "weight" : "reps";
  const lines = [
    { name: current.loaded ? "Heaviest set" : "Most reps", color: "#c6f432", points: current.series.map((p) => ({ on: p.on, v: p[field] })) },
    ...(current.loaded && current.series.length > 1 ? [{ name: "Estimated 1RM", color: "#e3fb9c", dashed: true, points: current.series.map((p) => ({ on: p.on, v: p.e1rm })) }] : []),
  ];
  const first = current.series[0];
  const last = current.series[current.series.length - 1];
  const gain = last[field] - first[field];

  const tops = list
    .filter((e) => e.loaded)
    .sort((a, b) => b.best.weight - a.best.weight)
    .slice(0, 8)
    .map((e) => ({ label: e.name, value: e.best.weight, hint: `${e.best.reps} reps on ${shortDate(e.best.on)}`, highlight: isRecent(e.best.on) }));

  return (
    <>
      <Card
        title="Strength"
        className="lg:col-span-12"
        delay={0.1}
        right={<span className="text-xs font-semibold text-white/55">Your maximums</span>}
      >
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            ["Heaviest lift", stats.heaviest ? `${stats.heaviest.best.weight} kg` : "None yet", stats.heaviest ? stats.heaviest.name : "Log a set with weight"],
            ["Best 1RM estimate", stats.strongest ? `${Math.round(stats.strongest.v)} kg` : "None yet", stats.strongest ? stats.strongest.name : ""],
            ["New records, 30 days", String(stats.recent), stats.recent === 1 ? "exercise at its best" : "exercises at their best"],
          ].map(([k, v, hint]) => (
            <div key={k} className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-white/55">{k}</dt>
              <dd className="mt-1.5 font-display text-3xl font-black leading-none text-gold">{v}</dd>
              {hint && <p className="mt-1.5 truncate text-xs text-white/60">{hint}</p>}
            </div>
          ))}
        </dl>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div role="tablist" aria-label="Exercise" className="flex flex-nowrap gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {list.map((e) => (
                <button
                  key={e.name}
                  role="tab"
                  aria-selected={e.name === current.name}
                  onClick={() => setPick(e.name)}
                  className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors ${
                    e.name === current.name ? "border-gold bg-gold text-ink" : "border-white/20 text-white/80 hover:border-gold hover:text-gold"
                  }`}
                >
                  {e.name}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="font-display text-4xl font-black leading-none">
                {current.best[field]}
                <span className="ml-1 text-lg text-white/55">{current.loaded ? "kg best" : "reps best"}</span>
              </p>
              <p className="text-sm text-white/65">
                {current.sessions} {current.sessions === 1 ? "session" : "sessions"}
                {current.series.length > 1 && <span className={gain >= 0 ? " font-bold text-gold" : " text-white/65"}> · {gain > 0 ? "+" : ""}{Math.round(gain * 10) / 10}{unit} since {shortDate(first.on)}</span>}
              </p>
            </div>

            <div className="mt-3">
              <LineChart
                series={lines}
                unit={unit}
                label={`${current.name}: ${lines.map((l) => `${l.name} from ${l.points[0].v} to ${l.points[l.points.length - 1].v}`).join(", ")}`}
              />
              {current.series.length < 2 && <p className="mt-2 text-sm text-white/60">Train this exercise on another day to see the line climb.</p>}
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/65" aria-hidden="true">
                {lines.map((l) => (
                  <li key={l.name} className="flex items-center gap-2">
                    <span className="h-0.5 w-5" style={{ background: l.color, opacity: l.dashed ? 0.7 : 1 }} />
                    {l.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="mb-3 font-display text-xl font-extrabold uppercase">Top lifts</h3>
            {tops.length > 0 ? (
              <HBars data={tops} unit=" kg" label={`Heaviest lift for each exercise: ${tops.map((t) => `${t.label} ${t.value} kg`).join(", ")}`} />
            ) : (
              <p className="text-sm text-white/65">Add weight to a set and your heaviest lifts rank here.</p>
            )}
          </div>
        </div>
      </Card>
    </>
  );
};

export default Strength;
