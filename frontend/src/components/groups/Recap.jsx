import { useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { plural } from "../../lib/plural";
import { Btn, PanelSkeleton } from "../ui";
import { card, errorText, ago } from "./util";

const describe = (s) =>
  s.mode === "each"
    ? `Everyone trains ${s.target} ${s.target === 1 ? "day" : "days"} in ${s.days} days`
    : `${plural(s.target, "training day")} together in ${plural(s.days, "day")}`;

const Recap = ({ groupId, onStarted }) => {
  const { url } = useContext(Context);
  const qc = useQueryClient();
  const key = ["group-recap", groupId];

  const { data, isError, refetch } = useQuery({
    queryKey: key,
    staleTime: 60000,
    queryFn: async () => (await axios.get(`${url}/groups/${groupId}/summary`)).data,
  });

  const write = useMutation({
    mutationFn: async () => (await axios.post(`${url}/groups/${groupId}/summary`)).data,
    onSuccess: (fresh) => {
      qc.setQueryData(key, fresh);
      if (fresh.reused) toast("This week's recap is less than an hour old, so it is already up to date.");
    },
    onError: (e) => toast.error(errorText(e, "Could not write the recap. Try again in a minute.")),
  });

  const startIt = useMutation({
    mutationFn: async (s) => (await axios.post(`${url}/groups/${groupId}/challenges`, { mode: s.mode, target: s.target, days: s.days })).data,
    onSuccess: () => {
      toast.success("Challenge started");
      qc.invalidateQueries({ queryKey: ["group-challenges", groupId] });
      onStarted?.();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (isError) {
    return (
      <p className={`${card} p-4 text-white/75`}>
        Could not load the recap.{" "}
        <button onClick={() => refetch()} className="font-semibold text-gold underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <PanelSkeleton label="Loading the recap" rows={2} />;

  const s = data.summary;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section aria-labelledby="rc-h">
        <h2 id="rc-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
          Weekly recap
        </h2>
        <div className={`${card} p-4 md:p-5`}>
          {s ? (
            <>
              <p className="text-lg leading-relaxed text-white/90">{s.body}</p>
              <p className="mt-4 text-xs text-white/50">
                {s.source === "ai" ? "Written by the AI coach from the group's numbers" : "Built straight from the group's numbers"} · {ago(s.at)}
              </p>
            </>
          ) : (
            <p className="text-white/70">
              No recap for this week yet. The coach reads the group's training days, streaks and quiet days, and writes a short summary. It only uses
              members who share their progress.
            </p>
          )}
          <div className="mt-5">
            <Btn variant={s ? "line" : "gold"} disabled={write.isPending} onClick={() => write.mutate()}>
              {write.isPending ? "Writing…" : s ? "Refresh recap" : "Write this week's recap"}
            </Btn>
          </div>
        </div>
      </section>

      <section aria-labelledby="sg-h">
        <h2 id="sg-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
          Next challenge
        </h2>
        {s?.suggestion ? (
          <div className={`${card} p-4 md:p-5`}>
            <p className="font-display text-2xl font-extrabold uppercase leading-tight text-gold">{describe(s.suggestion)}</p>
            {s.suggestion.why && <p className="mt-3 text-white/75">{s.suggestion.why}</p>}
            {data.canStart ? (
              <div className="mt-5">
                <Btn disabled={startIt.isPending} onClick={() => startIt.mutate(s.suggestion)}>
                  Start this challenge
                </Btn>
              </div>
            ) : (
              <p className="mt-4 text-sm text-white/55">Only the owner can start it. Ask them.</p>
            )}
          </div>
        ) : (
          <p className={`${card} p-4 text-white/70`}>Write the recap and the coach suggests a challenge for next week.</p>
        )}
      </section>
    </div>
  );
};

export default Recap;
