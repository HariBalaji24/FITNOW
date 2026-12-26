import { useMemo, useState } from "react";
import { card } from "./util";

/* The same ranking rules as the server (backend/utils/grouplogic.js), so the order never disagrees with it. */
const TABS = [
  { id: "days", label: "Training days", unit: "days", hint: "Days with at least one finished exercise, since Monday." },
  { id: "streak", label: "Streak", unit: "day streak", hint: "Current run of training days. One rest day does not break it." },
  { id: "improved", label: "Most improved", unit: "vs last week", hint: "Training days this week compared with last week." },
];

const value = (m, tab) => (tab === "streak" ? m.streak ?? 0 : tab === "improved" ? (m.weekDays ?? 0) - (m.prevWeekDays ?? 0) : m.weekDays ?? 0);
const shown = (m, tab) => {
  const v = value(m, tab);
  return tab === "improved" && v > 0 ? `+${v}` : String(v);
};

const rank = (members, tab) =>
  [...members].sort((a, b) => {
    if (!!a.sharing !== !!b.sharing) return a.sharing ? -1 : 1;
    return (
      value(b, tab) - value(a, tab) ||
      (b.weekDays ?? 0) - (a.weekDays ?? 0) ||
      (b.weekDone ?? 0) - (a.weekDone ?? 0) ||
      String(a.name).localeCompare(String(b.name))
    );
  });

const Badges = ({ m }) => (
  <>
    {m.isMe && <span className="rounded bg-gold px-1.5 py-0.5 text-[11px] font-bold uppercase text-ink">You</span>}
    {m.role === "owner" && <span className="text-xs text-white/50">Owner</span>}
    {m.doneToday && <span className="text-xs font-semibold text-gold">Trained today</span>}
  </>
);

const Leaderboard = ({ members, isOwner, onRemove }) => {
  const [tab, setTab] = useState("days");
  const meta = TABS.find((t) => t.id === tab);
  const ranked = useMemo(() => rank(members, tab), [members, tab]);
  const sharing = ranked.filter((m) => m.sharing);
  const priv = ranked.filter((m) => !m.sharing);
  // A podium only means something once somebody has a score to be proud of
  const podium = sharing.length >= 3 && value(sharing[0], tab) > 0 ? sharing.slice(0, 3) : [];
  const rest = podium.length ? sharing.slice(3) : sharing;
  const peak = Math.max(1, ...sharing.map((m) => Math.abs(value(m, tab))));

  const place = (i) => (i === 0 ? "order-2 sm:-mt-4" : i === 1 ? "order-1" : "order-3");
  const removeBtn = (m) => (
    <button
      onClick={() => onRemove(m.user_id)}
      aria-label={`Remove ${m.name}`}
      className="min-h-9 shrink-0 rounded-md border border-white/20 px-3 text-xs font-semibold text-white/70 transition-colors hover:border-orange-400 hover:text-orange-400"
    >
      Remove
    </button>
  );

  return (
    <section aria-labelledby="board-h" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h2 id="board-h" className="font-display text-3xl font-black uppercase leading-none">
          This week
        </h2>
        <div role="tablist" aria-label="Rank by" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-9 rounded-full border px-4 text-sm font-semibold transition-colors ${
                tab === t.id ? "border-gold bg-gold text-ink" : "border-white/20 text-white/75 hover:border-gold hover:text-gold"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-7 mt-3 text-sm leading-relaxed text-white/60">{meta.hint} Resets every Monday.</p>

      {podium.length > 0 && (
        <ol className="mb-7 grid grid-cols-3 items-end gap-3 sm:gap-4" aria-label="Top three">
          {podium.map((m, i) => (
            <li key={m.user_id} className={`${card} ${place(i)} px-3 py-5 text-center sm:px-5 sm:py-6 ${i === 0 ? "border-gold/60 bg-gold/5" : ""}`}>
              <p className={`font-display text-4xl font-black leading-none sm:text-5xl ${i === 0 ? "text-gold" : "text-white/40"}`}>{i + 1}</p>
              <p className="mt-3 truncate text-sm font-semibold sm:text-base">
                {m.name}
                {m.isMe && <span className="ml-1.5 rounded bg-gold px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-ink">You</span>}
              </p>
              <p className="mt-2 font-display text-3xl font-black leading-none sm:text-4xl">{shown(m, tab)}</p>
              <p className="mt-1.5 text-[11px] text-white/55 sm:text-xs">{meta.unit}</p>
            </li>
          ))}
        </ol>
      )}

      {(rest.length > 0 || priv.length > 0) && (
        <ul className="space-y-3">
          {rest.map((m, i) => (
            <li key={m.user_id} className={`${card} p-4 sm:p-5`}>
              <div className="flex items-center gap-4">
                <span className="w-7 shrink-0 text-center font-display text-3xl font-black text-white/30">{i + 1 + podium.length}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base font-semibold">
                    <span className="truncate">{m.name}</span>
                    <Badges m={m} />
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                    <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${Math.max(0, (value(m, tab) / peak) * 100)}%` }} />
                  </div>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block font-display text-4xl font-black leading-none">{shown(m, tab)}</span>
                  <span className="mt-1 block text-xs text-white/50">{meta.unit}</span>
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/60">
                  <span>{m.weekDays ?? 0} {(m.weekDays ?? 0) === 1 ? "day" : "days"} this week</span>
                  <span>{m.streak > 0 ? `${m.streak}-day streak` : "No streak yet"}</span>
                  <span>{m.total} {m.total === 1 ? "exercise" : "exercises"} total</span>
                </p>
                {isOwner && !m.isMe && removeBtn(m)}
              </div>
            </li>
          ))}
          {priv.map((m) => (
            <li key={m.user_id} className={`${card} flex items-center justify-between gap-4 px-5 py-4`}>
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-white/70">
                {m.name}
                <Badges m={m} />
                <span className="text-sm text-white/45">Keeps progress private</span>
              </p>
              {isOwner && !m.isMe && removeBtn(m)}
            </li>
          ))}
        </ul>
      )}
      {sharing.length === 0 && priv.length === 0 && <p className={`${card} p-6 text-white/70`}>No members yet.</p>}
    </section>
  );
};

export default Leaderboard;
