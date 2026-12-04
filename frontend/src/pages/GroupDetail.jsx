import { useContext, useEffect } from "react";
import axios from "axios";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, SignInGate, Btn, PageCover, PageSkeleton } from "../components/ui";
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
        <p className="mt-3 text-white/70">It may have been deleted, or you left it.</p>
        <div className="mt-6">
          <Btn to="/app/groups">Back to groups</Btn>
        </div>
      </Page>
    );
  }

  if (!group) {
    return <PageSkeleton label="Loading group" />;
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
      if (self) navigate("/app/groups");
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
      navigate("/app/groups");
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

  const trainedToday = group.members.filter((m) => m.doneToday).length;
  const small = "!min-h-10 !px-4 !py-2 !text-xs";
  const toggle = "flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 transition-colors hover:border-gold/50";

  return (
    <>
    <PageCover
      image={groupPhoto(group.id)}
      position="50% 40%"
      eyebrow={`${group.members.length} ${group.members.length === 1 ? "member" : "members"} · ${trainedToday} trained today`}
      title={group.name}
    >
      <div className="flex flex-col items-start gap-3 md:items-end">
        <div className="flex items-baseline gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-white/65">Invite code</span>
          <span className="font-display text-5xl font-black leading-none tracking-[0.2em] text-gold">{group.inviteCode}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn className={small} onClick={() => copy(group.inviteCode, "Code copied")}>Copy code</Btn>
          <Btn variant="line" className={small} onClick={() => copy(link, "Link copied")}>Copy link</Btn>
          {group.isOwner && <Btn variant="line" className={small} onClick={newCode}>New code</Btn>}
        </div>
      </div>
    </PageCover>
    <Page flush className="!pt-2">
      <Link to="/app/groups" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-white/70 transition-colors hover:text-gold">
        ← All groups
      </Link>

      {/* Tabs as a segmented control */}
      <div role="tablist" aria-label="Group sections" onKeyDown={onKey} className="mt-4 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-navy p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => goTab(t.id)}
            className={`min-h-11 rounded-lg px-2 font-display text-base font-extrabold uppercase tracking-wide transition-colors md:text-xl ${
              tab === t.id ? "bg-gold text-ink" : "text-white/65 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-6">
        {tab === "overview" && (
          <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-12">
            <Leaderboard members={group.members} isOwner={group.isOwner} onRemove={leave} />
            <Feed feed={group.feed} onReact={cheer} />
          </div>
        )}
        {tab === "challenges" && <Challenges groupId={id} />}
        {tab === "plans" && <Plans groupId={id} />}
        {tab === "recap" && <Recap groupId={id} onStarted={() => goTab("challenges")} />}
      </div>

      {/* Settings */}
      <details className="group mt-8 rounded-2xl border border-white/10 bg-navy">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 font-display text-xl font-extrabold uppercase">
          Group settings
          <span aria-hidden="true" className="text-gold transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <section className="grid gap-3 border-t border-white/10 p-4 md:grid-cols-2" aria-label="Your settings for this group">
          <label className={toggle}>
            <span className="font-semibold">Show my progress to this group</span>
            <input type="checkbox" checked={!!me?.sharing} onChange={() => setMine({ share_progress: !me?.sharing })} className="h-6 w-6 shrink-0 accent-[#c6f432]" />
          </label>
          <label className={toggle}>
            <span className="font-semibold">
              Mute this group <span className="block text-xs font-normal text-white/50">No new-activity count</span>
            </span>
            <input type="checkbox" checked={!!group.muted} onChange={() => setMine({ muted: !group.muted }, group.muted ? "Unmuted" : "Muted")} className="h-6 w-6 shrink-0 accent-[#c6f432]" />
          </label>
          <div className="flex flex-wrap items-end gap-3 md:col-span-2">
            {group.isOwner && <RenameGroup name={group.name} busy={act.isPending} onSave={rename} />}
            <Btn variant="line" className={small} onClick={() => leave(me.user_id)}>Leave group</Btn>
            {group.isOwner && (
              <button onClick={remove} className="min-h-10 rounded-md border-2 border-orange-400/60 px-4 text-xs font-bold uppercase tracking-wider text-orange-400 transition-colors hover:bg-orange-400 hover:text-ink">
                Delete group
              </button>
            )}
          </div>
        </section>
      </details>
    </Page>
    </>
  );
};

export default GroupDetail;
