import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Context } from "../../context/context";

const fmt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* Heaviest lift for each exercise the person has logged sets for. */
const Records = () => {
  const { id, url } = useContext(Context);
  const { data: rows } = useQuery({
    queryKey: ["records", id],
    enabled: !!id,
    staleTime: 60 * 1000,
    queryFn: async () => {
      try {
        return (await axios.get(`${url}/records/${id}`)).data;
      } catch {
        return [];
      }
    },
  });

  if (!rows) return null;
  return (
    <section aria-labelledby="pr-h" className="on-dark rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent bg-navy p-5 md:p-6">
      <h2 id="pr-h" className="font-display text-2xl font-extrabold uppercase leading-none">Personal records</h2>
      {rows.length === 0 ? (
        <p className="mt-3 max-w-lg text-sm text-white/70">
          Log sets with weight on a workout day. Your heaviest lift for each exercise lands here.
        </p>
      ) : (
        <ul className="mt-4 grid gap-x-8 divide-y divide-white/10 md:grid-cols-2 md:divide-y-0">
          {rows.map((r) => (
            <li key={r.exercise} className="flex items-baseline justify-between gap-4 border-b border-white/10 py-3">
              <span className="font-semibold">{r.exercise}</span>
              <span className="text-right">
                <span className="font-display text-2xl font-extrabold text-gold">{r.weight} kg</span>
                <span className="ml-2 text-sm text-white/60">&times; {r.reps} &middot; {fmt(r.on)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default Records;
