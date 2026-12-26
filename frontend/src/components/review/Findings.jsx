import { Rise } from "../ui";
import { SEV } from "./style";
import { Cites, Basis } from "./parts";

const Findings = ({ review, order, card }) => (
  <>
        {/* What to change */}
        {review.suggestions.length > 0 && (
          <Rise className={`${card} lg:col-span-2`}>
            <h2 className="font-display text-3xl font-extrabold uppercase">What to change first</h2>
            <ol className="mt-5 grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
              {review.suggestions.map((s, i) => (
                <li key={i} className="flex gap-4">
                  <span className="font-display text-4xl font-black leading-none text-gold">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="font-semibold">{s.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-white/70">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Rise>
        )}

        {/* Findings */}
        <Rise className={card}>
          <h2 className="font-display text-3xl font-extrabold uppercase">Needs attention</h2>
          {review.issues.length === 0 ? (
            <p className="mt-4 text-white/70">Nothing important to fix.</p>
          ) : (
            <ul className="mt-5 space-y-5">
              {review.issues.map((x, i) => (
                <li key={i} className="border-l-2 border-white/20 pl-4">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {x.title}
                    <span className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase ${(SEV[x.severity] || SEV.medium).cls}`}>
                      {(SEV[x.severity] || SEV.medium).label}
                    </span>
                    <Basis confidence={x.confidence} />
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-white/70">
                    {x.detail}
                    <Cites refs={x.refs} order={order} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Rise>

        <Rise delay={0.05} className={card}>
          <h2 className="font-display text-3xl font-extrabold uppercase">Strengths</h2>
          {review.good.length === 0 ? (
            <p className="mt-4 text-white/70">No clear strengths yet. Fix the items on the left and run the review again.</p>
          ) : (
            <ul className="mt-5 space-y-5">
              {review.good.map((g, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-ink" aria-hidden="true">
                    ✓
                  </span>
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {g.title}
                      <Basis confidence={g.confidence} />
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-white/70">
                      {g.detail}
                      <Cites refs={g.refs} order={order} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Rise>
  </>
);

export default Findings;
