import { useContext, useEffect } from "react";
import axios from "axios";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate, Btn, Rise } from "../components/ui";
import rack from "../assets/photos/rack.webp";
import { groupPhoto } from "../lib/photos";
import Leaderboard from "../components/groups/Leaderboard";
import Feed from "../components/groups/Feed";
import Challenges from "../components/groups/Challenges";
import Plans from "../components/groups/Plans";
import Recap from "../components/groups/Recap";
import RenameGroup from "../components/groups/RenameGroup";
import { errorText } from "../components/groups/util";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "challenges", label: "Challenges" },
  { id: "plans", label: "Plans" },
  { id: "recap", label: "Recap" },
];

const GroupDetail = () => {
  const { token, url } = useContext(Context);
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "overview";
  const goTab = (t) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });

  /* Loads now, then refreshes every 30 seconds so new workouts and cheers appear. */
  const { data: group, error } = useQuery({
    queryKey: ["group", id],
    enabled: !!token,
    staleTime: 0,
    refetchInterval: 30000,
    retry: (n, err) => err?.response?.status !== 404 && n < 2,
    queryFn: async () => (await axios.get(`${url}/groups/${id}`)).data,
  });
  const missing = error?.response?.status === 404;

  // Opening a group marks it as seen, which clears its new-activity count on the Groups page
  useEffect(() => {
    if (!token || !group) return;
    axios
      .post(`${url}/groups/${id}/seen`)
      .then(() => qc.invalidateQueries({ queryKey: ["groups"] }))
      .catch(() => {});
    // once per group opened, not on every refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id, !!group]);

  const reload = () => qc.invalidateQueries({ queryKey: ["group", id] });

  const act = useMutation({
    mutationFn: async (fn) => fn(),
    onError: (e) => toast.error(errorText(e)),
  });
  const run = (fn, ok) =>
    act.mutate(async () => {
      await fn();
      if (ok) toast.success(ok);
    });

  if (!token) return <SignInGate image={rack} title="Train together." body="Sign in to see your group." />;

  if (missing) {
    return (
      <Page>
        <h1 className="font-display text-5xl font-black uppercase">Group not found</h1>
        <p className="mt-3 max-w-md text-white/70">It may have been deleted, or you are no longer a member.</p>
        <div className="mt-6">
          <Btn to="/groups">Back to groups</Btn>
        </div>
      </Page>
    );
  }

  if (!group) {
    return (
      <Page>
        <p className="font-display text-4xl font-black uppercase text-white/60" role="status">
          Loading group
        </p>
      </Page>
    );
  }

  const link = `${window.location.origin}/join/${group.inviteCode}`;
  const copy = (text, msg) => navigator.clipboard.writeText(text).then(() => toast.success(msg));
  const me = group.members.find((m) => m.isMe);

  const newCode = () => {
    if (!window.confirm("Make a new code? The old code and link stop working.")) return;
    run(async () => {
      await axios.post(`${url}/groups/${id}/code`);
      await reload();
    }, "New code ready");
  };

  const setMine = (body, ok) =>
    run(async () => {
      await axios.put(`${url}/groups/${id}/me`, body);
      await reload();
      qc.invalidateQueries({ queryKey: ["groups"] });
    }, ok);

  const leave = (userId) => {
    const self = group.members.find((m) => m.user_id === userId)?.isMe;
    if (!window.confirm(self ? "Leave this group? Your plan stays as it is." : "Remove this member?")) return;
    run(async () => {
      await axios.delete(`${url}/groups/${id}/members/${userId}`);
      qc.invalidateQueries({ queryKey: ["groups"] });
      if (self) navigate("/groups");
      else await reload();
    });
  };

  const rename = (name) =>
    run(async () => {
      await axios.put(`${url}/groups/${id}`, { name });
      qc.invalidateQueries({ queryKey: ["groups"] });
      await reload();
    }, "Group renamed");

  const remove = () => {
    if (!window.confirm("Delete this group for everyone?")) return;
    run(async () => {
      await axios.delete(`${url}/groups/${id}`);
      qc.invalidateQueries({ queryKey: ["groups"] });
      navigate("/groups");
    });
  };

  const cheer = (item, emoji) =>
    run(async () => {
      await axios.post(`${url}/groups/${id}/react`, { user_id: item.userId, date: item.date, emoji });
      await reload();
    });

  const onKey = (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = TABS[(next + TABS.length) % TABS.length];
    goTab(t.id);
    document.getElementById(`tab-${t.id}`)?.focus();
  };

  return (
    <>
      <PageHero
        image={groupPhoto(group.id)}
        compact={group.members.length > 1}
        stats={[["Members", group.members.length], ["Trained today", group.members.filter((m) => m.doneToday).length]]}
        title={group.name}
        sub={`${group.members.length} ${group.members.length === 1 ? "member" : "members"}. Everyone sees finished workouts, nothing else.`}
      />
      <Page flush>
        <Link to="/groups" className="mb-8 inline-block font-semibold text-white/70 transition-colors hover:text-gold">
          ← All groups
        </Link>

        {/* Invite */}
        <Rise className="rounded-2xl border border-white/10 bg-navy p-6 md:flex md:items-center md:justify-between md:gap-8">
          <div>
            <p className="text-sm font-semibold text-white/60">Invite code</p>
            <p className="font-display text-6xl font-black leading-none tracking-[0.2em] text-gold">{group.inviteCode}</p>
            <p className="mt-2 text-sm text-white/55">Friends enter this code on the Groups page, or open the link.</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 md:mt-0">
            <Btn onClick={() => copy(group.inviteCode, "Code copied")}>Copy code</Btn>
            <Btn variant="line" onClick={() => copy(link, "Link copied")}>
              Copy link
            </Btn>
            {group.isOwner && (
              <Btn variant="line" onClick={newCode}>
                New code
              </Btn>
            )}
          </div>
        </Rise>

        {/* Tabs */}
        <div role="tablist" aria-label="Group sections" onKeyDown={onKey} className="mt-10 flex gap-1 overflow-x-auto border-b border-white/10">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => goTab(t.id)}
              className={`-mb-px min-h-11 shrink-0 border-b-2 px-4 py-3 font-display text-xl font-extrabold uppercase tracking-wide transition-colors md:px-6 md:text-2xl ${
                tab === t.id ? "border-gold text-gold" : "border-transparent text-white/60 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-8">
          {tab === "overview" && (
            <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
              <Leaderboard members={group.members} isOwner={group.isOwner} onRemove={leave} />
              <Feed feed={group.feed} onReact={cheer} />
            </div>
          )}
          {tab === "challenges" && <Challenges groupId={id} />}
          {tab === "plans" && <Plans groupId={id} />}
          {tab === "recap" && <Recap groupId={id} onStarted={() => goTab("challenges")} />}
        </div>

        {/* Settings */}
        <section className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/10 pt-8" aria-label="Your settings for this group">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
            <input
              type="checkbox"
              checked={!!me?.sharing}
              onChange={() => setMine({ share_progress: !me?.sharing })}
              className="h-6 w-6 accent-[#c6f432]"
            />
            <span className="font-semibold">Show my progress to this group</span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
            <input type="checkbox" checked={!!group.muted} onChange={() => setMine({ muted: !group.muted }, group.muted ? "Unmuted" : "Muted")} className="h-6 w-6 accent-[#c6f432]" />
            <span className="font-semibold">
              Mute this group <span className="font-normal text-white/50">(no new-activity count)</span>
            </span>
          </label>
          <button
            onClick={() => leave(me.user_id)}
            className="border-b-2 border-white/30 pb-0.5 font-semibold transition-colors hover:border-gold hover:text-gold"
          >
            Leave group
          </button>
          {group.isOwner && <RenameGroup name={group.name} busy={act.isPending} onSave={rename} />}
          {group.isOwner && (
            <button onClick={remove} className="border-b-2 border-orange-400/50 pb-0.5 font-semibold text-orange-400 transition-colors hover:border-orange-400">
              Delete group
            </button>
          )}
        </section>
      </Page>
    </>
  );
};

export default GroupDetail;
