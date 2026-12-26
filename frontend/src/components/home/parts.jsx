import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { EASE } from "../ui";

/* Small building blocks shared by the home page sections. */

export const Icon = ({ name }) => {
  const paths = {
    dumbbell: "M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11",
    plan: "M9 4h6M8 4a2 2 0 0 0-2 2v14h12V6a2 2 0 0 0-2-2M9 11h6M9 15h4",
    meal: "M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 21V3c-2 1-3 4-3 8h3",
    chat: "M4 5h16v11H9l-5 4z",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    muscle: "M5 14c0-4 3-8 7-8s7 4 7 8-3 5-7 5-7-1-7-5zM9 12c1 1 5 1 6 0",
    trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v2a3 3 0 0 0 4 3M16 6h4v2a3 3 0 0 1-4 3M12 13v4M8 20h8M10 17h4",
    users: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11a3 3 0 1 0-1-5.8M21 20a5 5 0 0 0-4-4.9",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
    bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
};

export const Reveal = ({ children, delay = 0, className = "" }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.9, ease: EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const HeroLine = ({ children, delay }) => {
  const reduce = useReducedMotion();
  return (
    <span className="block overflow-hidden pb-[0.05em]">
      <motion.span
        className="block"
        initial={reduce ? false : { y: "105%" }}
        animate={{ y: 0 }}
        transition={{ duration: 1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
};

/* A photo that drifts inside its frame as the page scrolls. */
export const ParallaxImage = ({ src, alt = "", className = "", range = 10, position }) => {
  const frame = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${range}%`, `${range}%`]);
  return (
    <div ref={frame} className={`overflow-hidden ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        style={{ y: reduce ? 0 : y, scale: reduce ? 1 : 1 + (range * 2) / 100, objectPosition: position }}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
};

export const Cta = ({ to, children, variant = "gold" }) => (
  <Link
    to={to}
    className={`inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-sm font-bold uppercase tracking-wider transition-transform duration-200 hover:-translate-y-0.5 ${
      variant === "gold" ? "bg-gold text-ink" : "border border-white/30 text-white hover:border-gold hover:text-gold"
    }`}
  >
    {children}
  </Link>
);
