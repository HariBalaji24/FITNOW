import { Link } from "react-router-dom";

const Sources = ({ review }) => (
    <section className="mt-10 max-w-3xl" aria-labelledby="refs">
      <h2 id="refs" className="font-display text-3xl font-extrabold uppercase">How this review works</h2>
      <p className="mt-3 text-sm leading-relaxed text-white/65">
        Your score comes from fixed checks against published training guidelines, so the same plan always gets the same score. Each finding is marked
        "Research-backed" when a source below supports it, or "Coaching practice" when it is common practice without firm research, such as push-to-pull
        balance and rest days. The AI coach writes the summary and the plan-specific changes. It does not set the score.
      </p>
      {review.refs.length > 0 && (
        <ol className="mt-5 space-y-3 text-sm">
          {review.refs.map((r, i) => (
            <li key={r.id} id={`ref-${r.id}`} className="flex gap-3 scroll-mt-28">
              <span className="font-bold text-gold">{i + 1}</span>
              <span>
                <a href={r.url} target="_blank" rel="noreferrer" className="inline-block py-2.5 font-semibold underline decoration-white/30 underline-offset-4 transition-colors hover:text-gold">
                  {r.title}
                </a>
                <span className="block text-xs text-white/50">{r.kind}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-6 text-xs text-white/45">
        General training guidance, not medical advice. Session times are estimates. If something hurts, stop and ask a doctor or physiotherapist.
      </p>
      <div className="mt-6">
        <Link to="/app/workouts" className="inline-block min-h-11 border-b-2 border-white/30 py-2 font-semibold transition-colors hover:border-gold hover:text-gold">
          Go to my workouts
        </Link>
      </div>
    </section>
);

export default Sources;
