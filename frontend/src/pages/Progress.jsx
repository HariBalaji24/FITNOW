import { useContext } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Context } from "../context/context";
import { Page, SignInGate, Rise, PageCover } from "../components/ui";
import shape from "../assets/photos/shape.webp";
import tattoo from "../assets/photos/tattoo.webp";
import rack from "../assets/photos/rack.webp";
import battle from "../assets/photos/battle.webp";
import Overview from "../components/dashboard/Overview";
import BodyTab from "../components/habits/BodyTab";
import PhotosTab from "../components/habits/PhotosTab";
import GoalsTab from "../components/habits/GoalsTab";
import { Flame } from "../components/habits/StreakPanel";

const TABS = [
  { id: "overview", label: "Overview", icon: "M3 13h8V3H3zM13 21h8V11h-8zM13 3v6h8V3zM3 21h8v-6H3z" },
  { id: "body", label: "Body", icon: "M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 21v-5a6 6 0 0 1 12 0v5" },
  { id: "photos", label: "Photos", icon: "M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" },
  { id: "goals", label: "Goals", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01" },
];
const COVERS = {
  overview: [battle, "50% 55%", "Your progress", "Sessions, strength and body, all in one place."],
  body: [shape, "50% 30%", "Body", "Weight and measurements, tracked over time."],
  photos: [tattoo, "50% 40%", "Photos", "Your before and after, side by side."],
  goals: [rack, "50% 40%", "Goals", "Set a weekly target and a reminder."],
};
const DAY = ["M", "T", "W", "T", "F", "S", "S"];

const Icon = ({ d }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const Progress = () => {
  const { token, id, url, streak } = useContext(Context);
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "overview";
  const setTab = (t) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });

  // Always re-checked on open (staleTime 0), because ticking a workout elsewhere changes this
  const { data } = useQuery({
    queryKey: ["workoutsDone", id],
    enabled: !!token && !!id,
    staleTime: 0,
    queryFn: async () => {
      const date = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      return (await axios.get(`${url}/workoutsdoneonday/${id}`, { params: { date } })).data;
    },
  });

  if (!token) {
    return (
      <SignInGate
        image={battle}
        title="See it add up."
        body="Sign in to see the sessions you have finished since your plan started."
      />
    );
  }

  const days = Array.isArray(data?.exercises) ? data.exercises : [];
  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + step + TABS.length) % TABS.length].id;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const [coverImg, coverPos, coverTitle, coverSub] = COVERS[tab];

  return (
    <>
    <PageCover image={coverImg} position={coverPos} title={coverTitle} sub={coverSub}>
      {streak && (
        <p className="flex items-center gap-3 font-display text-6xl font-black leading-none text-gold md:text-7xl">
          <Flame size={36} /> {streak.current}
          <span className="font-body text-sm font-bold uppercase tracking-wider text-white/70">{streak.current === 1 ? "session" : "sessions"}<br />in a row</span>
        </p>
      )}
    </PageCover>
    <Page flush className="!max-w-7xl !pt-4">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:items-start">
        {/* Side navigation: a column on desktop, a scrolling row on a phone */}
        <aside className="min-w-0 lg:sticky lg:top-24">
          <div
            role="tablist"
            aria-label="Progress sections"
            aria-orientation="vertical"
            onKeyDown={onKeyDown}
            className="on-dark flex w-full min-w-0 gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-navy p-2 lg:flex-col lg:overflow-visible"
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="tab-panel"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-wider transition-colors ${
                  tab === t.id ? "bg-gold text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon d={t.icon} />
                {t.label}
              </button>
            ))}
            <Link
              to="/app/rewards"
              className="flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-wider text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Icon d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
              Rewards
            </Link>
          </div>

          {streak && (
            <Rise className="on-dark mt-4 hidden rounded-2xl border border-white/10 bg-navy p-4 lg:block">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60">
                <Flame size={14} className="text-gold" /> Current streak
              </p>
              <p className="mt-1 font-display text-5xl font-black leading-none text-gold">
                {streak.current}
                <span className="ml-1.5 text-base font-extrabold uppercase text-white/55">{streak.current === 1 ? "session" : "sessions"}</span>
              </p>
              <ol className="mt-3 grid grid-cols-7 gap-1" aria-label="Days this week">
                {(streak.week || []).map((d, i) => (
                  <li key={d.date} className="flex flex-col items-center gap-1 text-[10px] font-bold text-white/50">
                    {DAY[i]}
                    <span className={`h-2.5 w-2.5 rounded-full ${d.done ? "bg-gold" : d.today ? "border border-gold" : "bg-white/15"}`}>
                      <span className="sr-only">{d.done ? "trained" : d.today ? "today" : ""}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Rise>
          )}
        </aside>

        <div className="min-w-0">
          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === "overview" && <Overview days={days} />}
            {tab === "body" && <BodyTab />}
            {tab === "photos" && <PhotosTab />}
            {tab === "goals" && <GoalsTab />}
          </div>
        </div>
      </div>
    </Page>
    </>
  );
};

export default Progress;
