import { Reveal } from "./parts";
import { steps } from "./content";

const Steps = () => (
      <section className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-32">
        <Reveal>
          <h2 className="font-display text-[clamp(3rem,7vw,5.5rem)] font-black uppercase leading-[0.9]">
            From sign&#8209;in to <span className="text-gold">first set</span>
          </h2>
        </Reveal>
        <ol className="mt-12 grid gap-5 md:grid-cols-4">
          {steps.map(([t, b], i) => (
            <li key={t}>
              <Reveal delay={i * 0.08} className="h-full">
                <div className="h-full rounded-2xl border border-white/10 bg-navy p-6">
                  <span className="font-display text-6xl font-black leading-none text-gold">0{i + 1}</span>
                  <h3 className="mt-6 font-display text-2xl font-extrabold uppercase">{t}</h3>
                  <p className="mt-2 text-sm text-white/70">{b}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>
);

export default Steps;
