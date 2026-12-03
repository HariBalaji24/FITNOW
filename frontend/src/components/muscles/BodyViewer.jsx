import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ANATOMY, findPart } from "../../lib/anatomy";
import { VIEWS, CANVAS, outline, viewOfPart } from "../../lib/bodyModel";

/* A still body, front or back. Hover a muscle to light its shape, click it for a pop-up. */
const BodyViewer = ({ group, partId, onSelect }) => {
  const reduce = useReducedMotion();
  const [view, setView] = useState("Front");
  const [open, setOpen] = useState(!!partId);
  const [hover, setHover] = useState(null);
  const [prev, setPrev] = useState(`${group}/${partId}`);

  // Something outside changed the selection (the tabs): show a side where it can be seen.
  if (prev !== `${group}/${partId}`) {
    setPrev(`${group}/${partId}`);
    setOpen(!!partId);
    const here = VIEWS[view].shapes.some((s) => (partId ? s.id === partId : ANATOMY[group].some((p) => p.id === s.id)));
    if (!here) {
      const target = partId ? viewOfPart(partId) : Object.keys(VIEWS).find((v) => VIEWS[v].shapes.some((s) => ANATOMY[group].some((p) => p.id === s.id)));
      if (target) setView(target);
    }
  }

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const { img, mask, shapes } = VIEWS[view];
  const info = partId ? findPart(partId) : null;
  const shape = info && shapes.find((s) => s.id === info.part.id);
  const centre = shape ? outline(shape) : null;
  const inGroup = (id) => ANATOMY[group]?.some((p) => p.id === id);
  const hoverInfo = hover ? findPart(hover) : null;

  const onRight = centre ? centre.cx < CANVAS.w / 2 : true;
  const popTop = centre && centre.cy > CANVAS.h * 0.42 ? 4 : 50; // the half away from the muscle

  return (
    <div className="select-none">
      <div className="mb-3 flex justify-center gap-2" role="tablist" aria-label="Body side">
        {Object.keys(VIEWS).map((v) => (
          <button
            key={v} role="tab" aria-selected={v === view}
            onClick={() => { setView(v); setOpen(false); }}
            className={`min-h-11 rounded-full border px-5 text-xs font-bold uppercase tracking-wider transition-colors ${
              v === view ? "border-gold bg-gold text-ink" : "border-white/20 text-white/80 hover:border-gold"
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div
        className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-3xl border border-white/10 bg-[#cdcdcd] shadow-[0_30px_80px_-20px_rgba(198,244,50,0.35)]"
        style={{ aspectRatio: `${CANVAS.w} / ${CANVAS.h}` }}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={view} src={img} alt={`Muscular human body, ${view.toLowerCase()} view`} draggable={false}
            initial={reduce ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>

        <svg viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`} className="absolute inset-0 h-full w-full" role="group" aria-label="Muscles"
          style={{ WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" }}>
          {shapes.map((s) => {
            const part = findPart(s.id);
            const on = hover === s.id || partId === s.id || (!partId && !hover && inGroup(s.id));
            return (
              <g
                key={`${view}-${s.id}`} role="button" tabIndex={0} aria-label={`${part.part.name}, ${part.group}`}
                onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(s.id)} onBlur={() => setHover(null)}
                onClick={() => { setOpen(true); onSelect(s.id, part.group); }}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(true), onSelect(s.id, part.group))}
                className="cursor-pointer outline-none"
                style={{ transition: "opacity .2s" }}
              >
                {outline(s).paths.map((p, i) => (
                  <path
                    key={i} d={p}
                    fill={on ? "rgba(198,244,50,.62)" : "transparent"}
                    stroke={on ? "#c6f432" : "transparent"} strokeWidth={on ? 1.5 : 0} strokeLinejoin="round"
                    style={{ filter: on ? "drop-shadow(0 0 5px rgba(198,244,50,.9))" : "none", transition: "fill .2s, stroke .2s" }}
                  />
                ))}
              </g>
            );
          })}
        </svg>

        {hoverInfo && (
          <span className="pointer-events-none absolute left-3 top-3 rounded bg-black/80 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#c6f432]">
            {hoverInfo.part.name}
          </span>
        )}

        <AnimatePresence>
          {open && info && centre && shape && (
            <motion.aside
              key={info.part.id}
              role="dialog" aria-label={info.part.name}
              initial={{ opacity: 0, scale: 0.25, rotateY: onRight ? -75 : 75, rotateX: 18, y: 20 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0, rotateX: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.3, rotateY: onRight ? -60 : 60 }}
              transition={{ type: "spring", stiffness: 190, damping: 17 }}
              className="on-dark absolute z-10 w-[74%] rounded-2xl border border-[#c6f432]/60 bg-black/85 p-3 text-white shadow-[0_0_40px_rgba(198,244,50,.45)] backdrop-blur-md sm:w-[64%]"
              style={{
                top: `${popTop}%`, [onRight ? "right" : "left"]: "3%",
                transformPerspective: 900, transformOrigin: onRight ? "100% 30%" : "0% 30%",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">{info.group}</p>
                  <h3 className="font-display text-2xl font-extrabold uppercase leading-none text-[#c6f432]">{info.part.name}</h3>
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-m-2.5 flex h-11 w-11 items-center justify-center text-white/70 hover:text-white">✕</button>
              </div>
              <p className="mt-1.5 text-[11px] italic leading-snug text-white/60">{info.part.muscle}</p>
              <p className="mt-1.5 text-xs leading-snug text-white/85">{info.part.does}</p>
              <ul className="mt-2 space-y-1">
                {info.part.exercises.map(([n], i) => (
                  <motion.li
                    key={n} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + i * 0.06 }}
                    className="border-l-2 border-[#c6f432]/70 pl-2 text-[13px] font-semibold leading-tight"
                  >
                    {n}
                  </motion.li>
                ))}
              </ul>
              <a href="#muscle-guide" onClick={() => setOpen(false)} className="mt-2 inline-block text-xs font-bold uppercase tracking-wider text-[#c6f432] underline underline-offset-2">
                Cues and sources ↓
              </a>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-3 text-center text-xs text-white/50">Tap a muscle on the body to see what it does and how to train it</p>
    </div>
  );
};

export default BodyViewer;
