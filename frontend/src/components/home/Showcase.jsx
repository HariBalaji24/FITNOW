import { useEffect, useRef, useState } from "react";
import { Player } from "@remotion/player";
import { useReducedMotion } from "framer-motion";
import ShowcaseComposition, { SHOWCASE } from "./ShowcaseComposition";
import { Reveal } from "./parts";

/* "See it in motion": a Remotion composition played live in the page.
   It loads only when scrolled near, and does not autoplay for people who prefer reduced motion. */
const Showcase = () => {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: "300px" });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);

  return (
    <section className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-24" aria-labelledby="motion-h">
      <Reveal className="mb-8">
        <h2 id="motion-h" className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-black uppercase leading-[0.9]">
          Your plan, your meals, your coach
        </h2>
      </Reveal>
      <div ref={box} className="aspect-video overflow-hidden rounded-3xl border border-white/10 bg-navy shadow-2xl shadow-black/40">
        {near && (
          <Player
            component={ShowcaseComposition}
            durationInFrames={SHOWCASE.frames}
            compositionWidth={SHOWCASE.width}
            compositionHeight={SHOWCASE.height}
            fps={SHOWCASE.fps}
            autoPlay={!reduce}
            loop
            controls={!!reduce}
            clickToPlay={false}
            style={{ width: "100%", height: "100%" }}
            acknowledgeRemotionLicense
          />
        )}
      </div>
    </section>
  );
};

export default Showcase;
