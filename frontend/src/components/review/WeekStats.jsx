import { Rise } from "../ui";

const WeekStats = ({ stats, card }) => {
  const [lo, hi] = stats?.band || [8, 16];
  const maxSets = Math.max(hi * 1.5, ...Object.values(stats?.groups || { x: 1 }));

  return (
    <>
    {/* Week at a glance */}
    {stats?.perDay && (
      <Rise className={`${card} lg:col-span-2`}>
        <h2 className="font-display text-3xl font-extrabold uppercase">Your week at a glance</h2>
        <div className="relative mt-5 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-white/50">
              <tr>
                <th className="pb-2 font-semibold">Day</th>
                <th className="pb-2 font-semibold">Focus</th>
                <th className="pb-2 text-right font-semibold">Exercises</th>
                <th className="pb-2 text-right font-semibold">Sets</th>
                <th className="pb-2 text-right font-semibold">Est. time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {stats.perDay.map((d) => (
                <tr key={d.day} className={d.rest ? "text-white/45" : ""}>
                  <td className="py-2.5 font-semibold">Day {d.day}</td>
                  <td className="py-2.5">{d.rest ? "Rest" : d.focus}</td>
                  <td className="py-2.5 text-right">{d.rest ? "–" : d.exercises}</td>
                  <td className="py-2.5 text-right">{d.rest ? "–" : d.sets}</td>
                  <td className="py-2.5 text-right">{d.rest ? "–" : `${d.minutes} min`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Rise>
    )}

    {/* Volume against the target band */}
    {stats?.groups && (
      <Rise className={`${card} lg:col-span-2`}>
        <h2 className="font-display text-3xl font-extrabold uppercase">Weekly sets per muscle group</h2>
        <p className="mt-2 text-sm text-white/60">
          The shaded band is the target for your experience level: {lo}-{hi} sets for a major muscle group.
        </p>
        <ul className="mt-5 space-y-3">
          {Object.entries(stats.groups)
            .filter(([g]) => g !== "cardio")
            .map(([g, n]) => (
              <li key={g} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-sm">
                <span className="capitalize text-white/70">{g}</span>
                <span className="relative h-3 rounded-full bg-white/10">
                  <span className="absolute inset-y-0 rounded-full bg-white/15" style={{ left: `${(lo / maxSets) * 100}%`, width: `${((hi - lo) / maxSets) * 100}%` }} />
                  <span className={`absolute inset-y-0 left-0 rounded-full ${n === 0 ? "bg-orange-400" : "bg-gold"}`} style={{ width: `${Math.max(n > 0 ? 2 : 0, (n / maxSets) * 100)}%` }} />
                </span>
                <span className="text-right font-semibold">{n}</span>
              </li>
            ))}
        </ul>
      </Rise>
    )}
    </>
  );
};

export default WeekStats;
