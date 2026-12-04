import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import workout from "../../assets/photos/workout.webp";
import food from "../../assets/photos/food.webp";
import bar from "../../assets/photos/bar.webp";
import battle from "../../assets/photos/battle.webp";

export const SHOWCASE = { width: 1280, height: 720, fps: 30, frames: 240 };

const CARDS = [
  { title: "7-day plan", sub: "Built from your answers", img: workout, pos: "50% 30%" },
  { title: "Meal plans", sub: "Five meals, your diet", img: food, pos: "50% 50%" },
  { title: "AI coach", sub: "Straight answers", img: bar, pos: "50% 40%" },
  { title: "Streaks", sub: "Watch it build", img: battle, pos: "50% 60%" },
];

const LINES = ["Plan it.", "Eat it.", "Lift it."];

/* A Remotion composition: four cards fly into 3D space while the camera sweeps side to side.
   It is a pure function of the frame number, so the same code renders to video or plays live in the page. */
const ShowcaseComposition = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const sweep = Math.sin((frame / durationInFrames) * Math.PI * 2);
  const fade = interpolate(frame, [0, 12, durationInFrames - 18, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#111111 0%,#050505 80%)", fontFamily: "Archivo, system-ui, sans-serif", overflow: "hidden" }}>
      {/* soft light behind the cards */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${50 + sweep * 12}% 55%, rgba(198,244,50,0.35), transparent 60%)` }} />

      {/* headline */}
      <div style={{ position: "absolute", top: 54, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 28, opacity: fade }}>
        {LINES.map((t, i) => {
          const p = spring({ frame: frame - 6 - i * 10, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <span
              key={t}
              style={{
                fontFamily: '"Big Shoulders Display", Impact, sans-serif',
                fontWeight: 900,
                fontSize: 84,
                textTransform: "uppercase",
                color: i === 2 ? "#c6f432" : "#f4f5ef",
                transform: `translateY(${(1 - p) * 40}px)`,
                opacity: p,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>

      {/* the 3D stage */}
      <AbsoluteFill style={{ perspective: 1400, opacity: fade }}>
        <div
          style={{
            position: "absolute",
            top: 190,
            left: 0,
            right: 0,
            height: 440,
            display: "flex",
            justifyContent: "center",
            gap: 40,
            transformStyle: "preserve-3d",
            transform: `rotateY(${sweep * 8}deg) rotateX(${4 + sweep * 2}deg)`,
          }}
        >
          {CARDS.map((c, i) => {
            const p = spring({ frame: frame - 14 - i * 9, fps, config: { damping: 15, stiffness: 90 } });
            const float = Math.sin(frame / 22 + i * 1.4) * 12;
            return (
              <div
                key={c.title}
                style={{
                  width: 252,
                  height: 400,
                  borderRadius: 28,
                  overflow: "hidden",
                  background: "#111111",
                  border: "1px solid rgba(225,242,250,0.2)",
                  boxShadow: "0 40px 80px rgba(0,0,0,0.45)",
                  transform: `translateY(${float}px) translateZ(${(1 - p) * -500}px) rotateY(${(1 - p) * -75}deg)`,
                  opacity: p,
                  transformStyle: "preserve-3d",
                }}
              >
                <Img src={c.img} style={{ width: "100%", height: 250, objectFit: "cover", objectPosition: c.pos, display: "block" }} />
                <div style={{ padding: "20px 22px" }}>
                  <div style={{ fontFamily: '"Big Shoulders Display", Impact, sans-serif', fontWeight: 800, fontSize: 38, textTransform: "uppercase", color: "#f4f5ef", lineHeight: 1 }}>{c.title}</div>
                  <div style={{ marginTop: 8, fontSize: 18, color: "rgba(225,242,250,0.7)" }}>{c.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

    </AbsoluteFill>
  );
};

export default ShowcaseComposition;
