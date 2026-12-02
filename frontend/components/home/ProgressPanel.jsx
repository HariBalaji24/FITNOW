import { motion } from "framer-motion";
import { EASE } from "../ui";
import { Reveal, Cta } from "./parts";
import { exampleRows } from "./content";

const ProgressPanel = ({ token }) => (
      <section className="on-dark bg-navy py-24 md:py-32">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-2 md:px-10">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold">Workout plan</p>
            <h2 className="mt-3 font-display text-[clamp(3rem,7vw,5.5rem)] font-black uppercase leading-[0.9]">
              Weekly progress
            </h2>
            <p className="mt-6 max-w-md text-lg text-white/75">
              Every exercise you tick off is counted. Your progress page shows the days you trained and how consistent
              you have been.
            </p>
            <div className="mt-9">
              <Cta to={token ? "/progress" : "/signin"} variant="line">
                View my progress →
              </Cta>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="mx-auto w-full max-w-sm rounded-3xl border border-white/10 bg-ink p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-white/50">Example week</p>
              <div className="relative mx-auto my-5 h-52 w-52">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="9" />
                  <motion.circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#c6f432"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={326.7}
                    initial={{ strokeDashoffset: 326.7 }}
                    whileInView={{ strokeDashoffset: 326.7 * 0.25 }}
                    viewport={{ once: true, amount: 0.6 }}
                    transition={{ duration: 1.6, ease: EASE, delay: 0.2 }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-6xl font-black leading-none text-gold">75%</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-white/60">completed</span>
                </div>
              </div>
              <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
                {exampleRows.map(([a, b]) => (
                  <li key={a} className="flex justify-between px-4 py-3 text-sm">
                    <span className="font-semibold">{a}</span>
                    <span className="text-white/60">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
);

export default ProgressPanel;
