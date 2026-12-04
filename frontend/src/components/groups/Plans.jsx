import { useContext, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { Btn, PanelSkeleton } from "../ui";
import { isRestDay, parseExercises } from "../../lib/plan";
import { plural } from "../../lib/plural";
import { card, errorText, ago, brief } from "./util";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const select = "fn-field !mt-0 !py-2.5 text-sm";

/* Both tabs of this page write into the person's own plan, so everything that reads the plan is refreshed. */
const useRefreshPlan = () => {
  const qc = useQueryClient();
  return () => {
    for (const k of ["workouts", "today", "workoutsDone", "streak"]) qc.invalidateQueries({ queryKey: [k] });
  };
};

/* ── The group's shared weekly plan ──────────────────────────────────────────── */

const GroupPlan = ({ groupId }) => {
  const { url } = useContext(Context);
  const qc = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const key = ["group-plan", groupId];
  const { data, isError, refetch } = useQuery({
    queryKey: key,
    staleTime: 0,
    queryFn: async () => (await axios.get(`${url}/groups/${groupId}/plan`)).data,
  });

  const run = (fn, ok, after) => ({
    mutationFn: fn,
    onSuccess: () => {
      if (ok) toast.success(ok);
      qc.invalidateQueries({ queryKey: key });
      after?.();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const setPlan = useMutation(run((body) => axios.put(`${url}/groups/${groupId}/plan`, body), "Group plan set"));
  const clear = useMutation(run(() => axios.delete(`${url}/groups/${groupId}/plan`), "Group plan removed"));
  const follow = useMutation(run(() => axios.post(`${url}/groups/${groupId}/plan/follow`), "The group plan is now your plan", refreshPlan));
  const unfollow = useMutation(run(() => axios.delete(`${url}/groups/${groupId}/plan/follow`), "Your old plan is back", refreshPlan));

  if (isError) {
    return (
      <p className={`${card} p-4 text-white/75`}>
        Could not load the group plan.{" "}
        <button onClick={() => refetch()} className="font-semibold text-gold underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <PanelSkeleton label="Loading the group plan" rows={2} />;

  const busy = setPlan.isPending || clear.isPending || follow.isPending || unfollow.isPending;
  const { plan } = data;

  return (
    <section aria-labelledby="gp-h">
      <h2 id="gp-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
        Group plan
      </h2>

      {plan ? (
        <div className={`${card} p-4 md:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-extrabold uppercase leading-tight">{plan.title}</p>
              <p className="mt-1 text-sm text-white/60">
                Set by {plan.by || "the owner"} · {ago(plan.at)} · {data.followers} {data.followers === 1 ? "member follows" : "members follow"} it
              </p>
            </div>
            {data.following && <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold uppercase text-ink">You follow this</span>}
          </div>

          <ol className="mt-5 grid gap-1.5 sm:grid-cols-2" aria-label="The week">
            {plan.days.map((d, i) => (
              <li key={d.day} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${d.rest ? "text-white/45" : "bg-white/[0.04] text-white/90"}`}>
                <span className="w-9 font-bold text-white/50">{WEEKDAYS[i]}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{d.rest ? "Rest" : d.focus}</span>
                {!d.rest && <span className="text-xs text-white/50">{plural(parseExercises(d.exercises).length, "exercise")}</span>}
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {data.following ? (
              <>
                <Btn
                  variant="line"
                  disabled={busy}
                  onClick={() => window.confirm("Put the group plan's latest version into your plan?") && follow.mutate()}
                >
                  Update to latest
                </Btn>
                <Btn
                  variant="line"
                  disabled={busy}
                  onClick={() => window.confirm("Restore the plan you had before following this one?") && unfollow.mutate()}
                >
                  Restore my old plan
                </Btn>
              </>
            ) : (
              <Btn
                disabled={busy}
                onClick={() => window.confirm("This replaces your weekly plan with the group plan. Your current plan is kept, and you can restore it any time. Continue?") && follow.mutate()}
              >
                Follow this plan
              </Btn>
            )}
            {data.canSet && (
              <button
                onClick={() => window.confirm("Remove the group plan? People who follow it keep the plan they have now.") && clear.mutate()}
                className="text-sm font-semibold text-white/55 underline underline-offset-4 transition-colors hover:text-orange-400"
              >
                Remove group plan
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-white/50">
            Following puts these seven days into your own plan, so Today, Workouts and ticking all use it. You cannot switch on a day you have already trained.
          </p>
        </div>
      ) : (
        <p className={`${card} p-4 text-white/70`}>
          {data.canSet ? "No group plan yet. Pick one below and everyone can follow it with one tap." : "The owner has not set a group plan yet."}
        </p>
      )}

      {data.canSet && (
        <div className="mt-5">
          <h3 className="mb-3 font-display text-xl font-extrabold uppercase">{plan ? "Change the plan" : "Choose a plan"}</h3>
          <ul className="grid gap-3 sm:grid-cols-3">
            {data.templates.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (!plan || window.confirm("Replace the group plan?")) && setPlan.mutate({ template: t.id })}
                  className={`${card} h-full w-full p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold disabled:opacity-50`}
                >
                  <span className="block font-semibold leading-snug">{t.title}</span>
                  <span className="mt-1.5 block text-xs text-white/60">{t.blurb}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={busy}
            onClick={() => (!plan || window.confirm("Replace the group plan?")) && setPlan.mutate({ fromMine: true })}
            className="mt-3 text-sm font-semibold text-gold underline underline-offset-4 disabled:opacity-50"
          >
            Use my own plan instead
          </button>
        </div>
      )}
    </section>
  );
};

/* ── Workouts members have shared ────────────────────────────────────────────── */

const Shared = ({ groupId }) => {
  const { url, id: userId } = useContext(Context);
  const qc = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const key = ["group-shared", groupId];
  const [shareDay, setShareDay] = useState("");
  const [openId, setOpenId] = useState(null);
  const [intoDay, setIntoDay] = useState("");

  const { data: list, isError, refetch } = useQuery({
    queryKey: key,
    staleTime: 0,
    refetchInterval: 60000,
    queryFn: async () => (await axios.get(`${url}/groups/${groupId}/shared`)).data,
  });
  const { data: mine = [] } = useQuery({
    queryKey: ["workouts", userId],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getworkouts/${userId}`)).data,
  });

  const training = (Array.isArray(mine) ? mine : []).filter((d) => !isRestDay(d));

  const share = useMutation({
    mutationFn: async () => (await axios.post(`${url}/groups/${groupId}/shared`, { day: Number(shareDay) })).data,
    onSuccess: () => {
      toast.success("Shared with the group");
      setShareDay("");
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: async (sid) => (await axios.delete(`${url}/groups/${groupId}/shared/${sid}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e) => toast.error(errorText(e)),
  });
  const copy = useMutation({
    mutationFn: async ({ sid, day }) => (await axios.post(`${url}/groups/${groupId}/shared/${sid}/copy`, { day })).data,
    onSuccess: (r) => {
      toast.success(`Added to your Day ${r.day}`);
      setOpenId(null);
      setIntoDay("");
      refreshPlan();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <section aria-labelledby="sh-h">
      <h2 id="sh-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
        Shared workouts
      </h2>

      {training.length > 0 && (
        <form
          className={`${card} mb-4 flex flex-wrap items-end gap-3 p-4`}
          onSubmit={(e) => {
            e.preventDefault();
            if (shareDay) share.mutate();
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="share-day" className="block text-sm font-semibold text-white/60">
              Share one of your workouts
            </label>
            <select id="share-day" value={shareDay} onChange={(e) => setShareDay(e.target.value)} className={`${select} mt-1.5 w-full`}>
              <option value="">Choose a day</option>
              {training.map((d) => (
                <option key={d.day} value={d.day}>
                  Day {d.day} · {d.focus}
                </option>
              ))}
            </select>
          </div>
          <Btn type="submit" disabled={!shareDay || share.isPending} className="!px-5 !py-2.5">
            Share
          </Btn>
        </form>
      )}

      {isError ? (
        <p className={`${card} p-4 text-white/75`}>
          Could not load shared workouts.{" "}
          <button onClick={() => refetch()} className="font-semibold text-gold underline underline-offset-4">
            Try again
          </button>
        </p>
      ) : !list ? (
        <PanelSkeleton label="Loading shared workouts" rows={2} />
      ) : list.length === 0 ? (
        <p className={`${card} p-4 text-white/70`}>Nothing shared yet. Share a day from your plan and the group can copy it.</p>
      ) : (
        <ul className="grid gap-3">
          {list.map((w) => {
            const ex = parseExercises(w.exercises);
            const open = openId === w.id;
            return (
              <li key={w.id} className={`${card} p-4 md:p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-2xl font-extrabold uppercase leading-tight">{w.focus}</p>
                    <p className="mt-0.5 text-xs text-white/55">
                      {w.mine ? "You" : w.by} · {ago(w.at)} · {plural(ex.length, "exercise")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {!w.mine && (
                      <button
                        onClick={() => {
                          setOpenId(open ? null : w.id);
                          setIntoDay("");
                        }}
                        aria-expanded={open}
                        className="rounded-md border border-gold px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-gold transition-colors hover:bg-gold hover:text-ink"
                      >
                        Add to my plan
                      </button>
                    )}
                    <button
                      onClick={() => window.confirm("Remove this shared workout?") && remove.mutate(w.id)}
                      className="text-xs font-semibold text-white/50 underline underline-offset-4 hover:text-orange-400"
                      aria-label={`Remove ${w.focus}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-white/70">{brief(ex).join(" · ")}</p>

                {open && (
                  <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-white/15 p-3">
                    <div className="min-w-0 flex-1">
                      <label htmlFor={`into-${w.id}`} className="block text-xs font-semibold text-white/60">
                        Replace which day of your plan?
                      </label>
                      <select id={`into-${w.id}`} value={intoDay} onChange={(e) => setIntoDay(e.target.value)} className={`${select} mt-1.5 w-full`}>
                        <option value="">Choose a day</option>
                        {Array.from({ length: 7 }, (_, i) => {
                          const d = (Array.isArray(mine) ? mine : []).find((x) => Number(x.day) === i + 1);
                          return (
                            <option key={i} value={i + 1}>
                              {WEEKDAYS[i]} · Day {i + 1}
                              {d ? ` · ${isRestDay(d) ? "Rest" : d.focus}` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <Btn
                      type="button"
                      disabled={!intoDay || copy.isPending}
                      onClick={() => window.confirm(`Day ${intoDay} of your plan will be replaced. Continue?`) && copy.mutate({ sid: w.id, day: Number(intoDay) })}
                      className="!px-5 !py-2.5"
                    >
                      Replace
                    </Btn>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

const Plans = ({ groupId }) => (
  <div className="grid gap-6 lg:grid-cols-2 lg:gap-6">
    <GroupPlan groupId={groupId} />
    <Shared groupId={groupId} />
  </div>
);

export default Plans;
