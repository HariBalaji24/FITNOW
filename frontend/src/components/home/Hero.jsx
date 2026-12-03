import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { EASE } from "../ui";
import { Cta, HeroLine, Icon } from "./parts";
import { hero, strip } from "./content";

const Hero = ({ start }) => {
  const reduce = useReducedMotion();
  const heroRef = useRef(null);
  const { scrollYProgress: hs } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const photoY = useTransform(hs, [0, 1], ["0%", "22%"]);
  const textY = useTransform(hs, [0, 1], ["0%", "-14%"]);

  return (
    <section ref={heroRef} className="on-dark relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink">
        <motion.div style={{ y: reduce ? 0 : photoY }} className="absolute inset-x-0 top-0 -z-10 h-[62%] md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[62%]">
          <motion.img
            src={hero}
            alt=""
            initial={reduce ? false : { scale: 1.12, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.6, ease: EASE }}
            className="h-full w-full -scale-x-100 object-cover object-[58%_10%] md:object-[100%_20%]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-transparent md:from-ink md:via-ink/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
        </motion.div>

        <motion.div
          style={{ y: reduce ? 0 : textY }}
          className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 pb-10 pt-[min(52svh,28rem)] md:px-10 md:pt-32"
        >
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="mb-5 text-sm font-bold uppercase tracking-[0.3em] text-gold"
          >
            Stronger every day
          </motion.p>
          <h1 className="font-display text-[clamp(4rem,11vw,9.5rem)] font-black uppercase leading-[0.84]">
            <HeroLine delay={0.15}>Build your</HeroLine>
            <HeroLine delay={0.28}>best self</HeroLine>
          </h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.6 }}
            className="mt-8 max-w-md text-lg text-white/85"
          >
            Tell FitNow your body, your goal and the kit you have. It writes the workouts and the meals, then coaches you
            through them.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.75 }}
            className="mt-9 flex flex-wrap gap-4"
          >
            <Cta to={start}>Get started →</Cta>
            <Cta to="/workouts" variant="line">
              See the workouts
            </Cta>
          </motion.div>
        </motion.div>

        {/* feature strip */}
        <div className="relative mx-auto grid w-full max-w-7xl grid-cols-2 gap-y-6 px-5 pb-10 md:grid-cols-4 md:px-10">
          {strip.map(([icon, title, sub], i) => (
            <motion.div
              key={title}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.9 + i * 0.08 }}
              className="flex flex-col items-center text-center md:border-l md:border-white/15 md:first:border-l-0"
            >
              <span className="text-gold">
                <Icon name={icon} />
              </span>
              <span className="mt-2 text-xs font-bold uppercase tracking-wider">{title}</span>
              <span className="text-xs text-white/60">{sub}</span>
            </motion.div>
          ))}
        </div>
      </section>
  );
};

export default Hero;
