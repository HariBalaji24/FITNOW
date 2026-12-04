import { useContext, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { Btn, PanelSkeleton } from "../ui";
import { card, errorText, ago } from "./util";

const TYPES = [
  { id: "total", label: "Together", hint: "Everyone's training days add up to one target." },
  { id: "each", label: "Everyone", hint: "Every member has to reach the target." },
];

const Bar = ({ value, max, label }) => (
  <div className="h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
    <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

const Challenges = ({ groupId }) => {
  const { url } = useContext(Context);
  const qc = useQueryClient();
  const key = ["group-challenges", groupId];
  const [mode, setMode] = useState("total");
  const [target, setTarget] = useState(""); // empty until the person types; the box shows a sensible default
  const [days, setDays] = useState(7);

  const { data, isError, refetch } = useQuery({
    queryKey: key,
    staleTime: 0,
    refetchInterval: 30000,
    queryFn: async () => (await axios.get(`${url}/groups/${groupId}/challenges`)).data,
  });

  const done = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["group", groupId] });
  };

  const create = useMutation({
    mutationFn: async (body) => (await axios.post(`${url}/groups/${groupId}/challenges`, body)).data,
    onSuccess: () => {
      toast.success("Challenge started");
      done();
    },
    onError: (e) => toast.error(errorText(e, "Could not start the challenge")),
  });

  const remove = useMutation({
    mutationFn: async (id) => (await axios.delete(`${url}/groups/${groupId}/challenges/${id}`)).data,
    onSuccess: done,
    onError: (e) => toast.error(errorText(e)),
  });

  if (isError) {
    return (
      <p className={`${card} p-4 text-white/75`}>
        Could not load challenges.{" "}
        <button onClick={() => refetch()} className="font-semibold text-gold underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <PanelSkeleton label="Loading challenges" rows={2} />;

  // Nobody can train more than once a day, so a shared target tops out at members x days
  const maxTarget = mode === "each" ? days : Math.min(300, (data.sharing || 1) * days);
  const shown = target === "" ? String(Math.min(12, maxTarget)) : target;
  const targetBad = !(Number(shown) >= 1 && Number(shown) <= maxTarget);
  const submit = (e) => {
    e.preventDefault();
    if (targetBad) return;
    create.mutate({ mode, target: Number(shown), days: Number(days) });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section aria-labelledby="ch-h">
        <h2 id="ch-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
          Challenges
        </h2>
        {data.active.length === 0 ? (
          <p className={`${card} p-4 text-white/70`}>
            No challenge running.{data.canCreate ? " Start one and every member who finishes it earns " : " The owner can start one, and everyone who finishes it earns "}
            <span className="font-semibold text-gold">{data.xp} bonus XP</span> and the Team player badge.
          </p>
        ) : (
          <ul className="grid gap-3">
            {data.active.map((c) => (
              <li key={c.id} className={`${card} p-4 md:p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-2xl font-extrabold uppercase leading-tight">{c.title}</p>
                    <p className="mt-1 text-sm text-white/60">
                      {c.left} {c.left === 1 ? "day" : "days"} left · earns {data.xp} XP each
                    </p>
                  </div>
                  <p className="text-right">
                    <span className="block font-display text-5xl font-black leading-none text-gold">
                      {c.progress}
                      <span className="text-3xl text-white/50">/{c.outOf}</span>
                    </span>
                    <span className="text-xs text-white/55">{c.mode === "each" ? "members there" : "training days"}</span>
                  </p>
                </div>
                <div className="mt-4">
                  <Bar value={c.progress} max={c.outOf} label={c.title} />
                </div>
                {c.people.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label="Training days so far">
                    {c.people.map((p, i) => (
                      <li key={i} className={`rounded-full border px-3 py-1 text-sm ${c.mode === "each" && p.days >= c.target ? "border-gold text-gold" : "border-white/15 text-white/75"}`}>
                        {p.isMe ? "You" : p.name} <span className="font-bold">{p.days}</span>
                        {c.mode === "each" && <span className="text-white/45">/{c.target}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {data.canCreate && (
                  <button
                    onClick={() => window.confirm("Remove this challenge?") && remove.mutate(c.id)}
                    className="mt-4 text-sm font-semibold text-white/55 underline underline-offset-4 transition-colors hover:text-orange-400"
                  >
                    Remove challenge
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {data.privateCount > 0 && (
          <p className="mt-3 text-sm text-white/55">
            {data.privateCount} {data.privateCount === 1 ? "member keeps" : "members keep"} progress private and {data.privateCount === 1 ? "is" : "are"} not counted.
          </p>
        )}

        {data.past.length > 0 && (
          <>
            <h3 className="mb-2 mt-6 font-display text-xl font-extrabold uppercase">Finished</h3>
            <ul className={`${card} divide-y divide-white/10 px-5`}>
              {data.past.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                  <span className="font-semibold">{p.title}</span>
                  <span className={p.status === "won" ? "font-semibold text-gold" : "text-white/55"}>
                    {p.status === "won" ? `Won${p.myXp ? ` · you earned ${p.myXp} XP` : ""}` : "Time ran out"}
                    {p.at && <span className="font-normal text-white/45"> · {ago(p.at)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {data.canCreate && data.active.length > 0 && (
        <p className={`${card} self-start p-4 text-sm text-white/70`}>
          A challenge is already running. Remove it or let it finish to start a new one.
        </p>
      )}

      {data.canCreate && data.active.length === 0 && (
        <section aria-labelledby="new-h">
          <h2 id="new-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
            New challenge
          </h2>
          <form onSubmit={submit} className={`${card} p-4 md:p-5`}>
            <fieldset>
              <legend className="text-sm font-semibold text-white/60">Type</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {TYPES.map((t) => (
                  <label
                    key={t.id}
                    className={`cursor-pointer rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
                      mode === t.id ? "border-gold bg-gold/10" : "border-white/15 hover:border-white/40"
                    }`}
                  >
                    <input type="radio" name="mode" value={t.id} checked={mode === t.id} onChange={() => setMode(t.id)} className="sr-only" />
                    <span className="block font-semibold">{t.label}</span>
                    <span className="mt-0.5 block text-xs text-white/60">{t.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="ch-target" className="block text-sm font-semibold text-white/60">
                  {mode === "each" ? "Days each" : "Training days"}
                </label>
                <input id="ch-target" type="number" inputMode="numeric" min={1} max={maxTarget} value={shown} onChange={(e) => setTarget(e.target.value)} aria-invalid={targetBad} aria-describedby="ch-target-err" className="fn-field" />
                <p id="ch-target-err" role="alert" className="mt-1 min-h-4 text-xs font-semibold text-orange-400">
                  {targetBad ? `Pick 1 to ${maxTarget}. ${mode === "total" ? `${data.sharing || 1} ${(data.sharing || 1) === 1 ? "person" : "people"} can train at most ${maxTarget} days in ${days}.` : ""}` : ""}
                </p>
              </div>
              <div>
                <label htmlFor="ch-days" className="block text-sm font-semibold text-white/60">
                  Lasts
                </label>
                <select id="ch-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="fn-field">
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                  <option value={30}>30 days</option>
                </select>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/55">
              Starts today. Only members who share their progress are counted. Winners earn {data.xp} XP.
            </p>
            <Btn type="submit" className="mt-5" disabled={create.isPending || targetBad}>
              Start challenge
            </Btn>
          </form>
        </section>
      )}
    </div>
  );
};

export default Challenges;
