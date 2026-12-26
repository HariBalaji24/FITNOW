import { Link } from "react-router-dom";
import { Reveal, Icon } from "./parts";
import { features } from "./content";

/* Quick-access buttons for the pages that no longer sit in the navbar. */
export const QuickAccess = ({ token, items }) => (
  <section className="mx-auto max-w-7xl px-5 pt-10 md:px-10 md:pt-14" aria-label="Quick access">
    <Reveal>
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((q) => (
          <Link
            key={q.to}
            to={token ? q.to : "/signup"}
            className="group on-dark flex items-center gap-4 rounded-2xl border border-white/15 bg-navy p-4 transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:border-gold"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-ink">
              <Icon name={q.icon} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-2xl font-extrabold uppercase leading-none">{q.label}</span>
              <span className="mt-1 block text-sm text-white/60">{q.sub}</span>
            </span>
            <span aria-hidden="true" className="text-xl text-gold transition-transform group-hover:translate-x-1">→</span>
          </Link>
        ))}
      </div>
    </Reveal>
  </section>
);

const Programs = ({ token }) => (
  <section className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-24">
    <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div>
        <h2 className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-black uppercase leading-[0.9]">Everything in one place</h2>
      </div>
      <p className="text-white/70">New features are marked.</p>
    </Reveal>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {features.map((f, i) => {
        const big = i === 0;
        return (
          <Reveal key={f.title} delay={(i % 4) * 0.06} className={`h-full ${big ? "lg:col-span-2 lg:row-span-2" : ""}`}>
            <Link
              to={token ? f.to : "/signup"}
              className="group on-dark relative flex h-full flex-col overflow-hidden rounded-xl bg-navy transition-colors duration-200 hover:bg-ice"
            >
              <span className={`relative block overflow-hidden ${big ? "h-64 lg:h-80" : "h-32"}`}>
                <img src={f.img} alt="" width={640} height={288} loading="lazy" style={{ objectPosition: f.pos }} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </span>
              <span className="min-w-0 flex-1 p-5">
                <span className="flex items-center gap-2">
                  <span className={`font-display font-extrabold uppercase leading-none ${big ? "text-4xl" : "text-2xl"}`}>{f.title}</span>
                  {f.fresh && <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-black uppercase text-ink">New</span>}
                </span>
                <span className={`mt-2 block leading-relaxed text-white/70 ${big ? "text-base" : "text-sm"}`}>{f.text}</span>
              </span>
            </Link>
          </Reveal>
        );
      })}
    </div>
  </section>
);

export default Programs;
