import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { Reveal, ParallaxImage, Cta } from "./parts";
import { rack } from "./content";

const Close = ({ start, token }) => {
  const reduce = useReducedMotion();
  const closeRef = useRef(null);
  const { scrollYProgress: cs } = useScroll({ target: closeRef, offset: ["start end", "end start"] });
  const wordX = useTransform(cs, [0, 1], ["6%", "-40%"]);

  return (
    <section ref={closeRef} className="on-dark relative isolate overflow-hidden bg-ink">
        <ParallaxImage src={rack} position="50% 30%" className="absolute inset-0 -z-10 opacity-40" range={8} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/50 to-ink" />
        <motion.p
          aria-hidden="true"
          style={{ x: reduce ? 0 : wordX }}
          className="pointer-events-none absolute -top-2 left-0 -z-10 whitespace-nowrap font-display text-[22vw] font-black uppercase leading-none text-white/[0.05]"
        >
          Push Pull Squat Hinge Carry
        </motion.p>
        <div className="mx-auto max-w-7xl px-5 py-28 md:px-10 md:py-40">
          <Reveal>
            <h2 className="max-w-4xl font-display text-[clamp(3.5rem,9vw,8rem)] font-black uppercase leading-[0.86]">
              The best time to start was yesterday.
              <br />
              <span className="text-gold">The next best is now.</span>
            </h2>
            <div className="mt-10">
              <Cta to={start}>{token ? "Open my workouts →" : "Join now →"}</Cta>
            </div>
          </Reveal>
        </div>
      </section>
  );
};

export default Close;
