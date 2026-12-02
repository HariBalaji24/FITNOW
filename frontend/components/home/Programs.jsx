import { Link } from "react-router-dom";
import { Reveal, Icon } from "./parts";
import { programs } from "./content";

const Programs = ({ token }) => (
      <section className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-32">
        <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold">What you get</p>
            <h2 className="mt-3 font-display text-[clamp(3rem,7vw,5.5rem)] font-black uppercase leading-[0.9]">
              Train your way
            </h2>
          </div>
          <p className="max-w-sm text-white/70">Everything is generated from your answers, so nothing is generic.</p>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {programs.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08}>
              <Link
                to={token ? p.to : "/signin"}
                className="group on-dark relative flex h-[26rem] flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-navy p-6"
              >
                <img
                  src={p.img}
                  alt=""
                  loading="lazy"
                  style={{ objectPosition: p.pos }}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/10" />
                <span className="relative mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-gold text-gold">
                  <Icon name={p.icon} />
                </span>
                <h3 className="relative font-display text-3xl font-extrabold uppercase">{p.title}</h3>
                <p className="relative mt-1 text-sm text-white/75">{p.text}</p>
                <span className="relative mt-4 text-xs font-bold uppercase tracking-wider text-gold">Open →</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
);

export default Programs;
