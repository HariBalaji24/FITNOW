import { card, ago } from "./util";

const EMOJI = [
  ["💪", "Strong"],
  ["🔥", "On fire"],
  ["👏", "Well done"],
];

const dayLabel = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  if (iso === today) return "today";
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - d.getTime()) / 86400000);
  return diff === 1 ? "yesterday" : d.toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
};

const Cheers = ({ item, onReact }) => (
  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Cheer ${item.name} on`}>
    {EMOJI.map(([e, label]) => {
      const r = item.reactions[e];
      const mine = !!r?.mine;
      const n = r?.n || 0;
      // You cannot cheer yourself, but you can see what others sent
      if (item.isMe && n === 0) return null;
      return (
        <button
          key={e}
          type="button"
          disabled={item.isMe}
          aria-pressed={mine}
          aria-label={`${label}${n ? `, ${n}` : ""}`}
          onClick={() => onReact(item, e)}
          className={`flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm transition-colors disabled:cursor-default ${
            mine ? "border-gold bg-gold/15 text-gold" : "border-white/15 text-white/75 hover:border-gold enabled:hover:text-gold"
          }`}
        >
          <span aria-hidden="true">{e}</span>
          {n > 0 && <span className="text-xs font-bold">{n}</span>}
        </button>
      );
    })}
  </div>
);

const Feed = ({ feed, onReact }) => (
  <section aria-labelledby="feed-h" className="min-w-0">
    <h2 id="feed-h" className="mb-3 font-display text-2xl font-black uppercase leading-none md:text-3xl">
      Activity
    </h2>
    {feed.length === 0 ? (
      <p className={`${card} p-5 leading-relaxed text-white/70`}>Nothing yet. When someone finishes a workout it shows up here, and you can cheer them on.</p>
    ) : (
      <ul className={`${card} divide-y divide-white/10 px-5`}>
        {feed.map((a, i) =>
          a.type === "challenge" ? (
            <li key={`c${i}`} className={`${card} border-gold/40 p-4 text-sm leading-relaxed`}>
              <p>
                <span className="font-semibold text-gold">Challenge won.</span> The group reached &ldquo;{a.title}&rdquo;.
              </p>
              <p className="mt-1.5 text-xs text-white/50">
                {a.winners} {a.winners === 1 ? "member" : "members"} earned bonus XP · {ago(a.at)}
              </p>
            </li>
          ) : (
            <li key={`${a.userId}-${a.date}`} className={`${card} p-4 text-sm leading-relaxed`}>
              <p>
                <span className="font-semibold">{a.isMe ? "You" : a.name}</span> finished {a.count} {a.count === 1 ? "exercise" : "exercises"}
                {a.exercises.length > 0 && <span className="text-gold"> · {a.exercises.join(", ")}</span>}
              </p>
              <p className="mt-1.5 text-xs text-white/50">
                {dayLabel(a.date)} · {ago(a.at)}
              </p>
              <Cheers item={a} onReact={onReact} />
            </li>
          )
        )}
      </ul>
    )}
  </section>
);

export default Feed;
