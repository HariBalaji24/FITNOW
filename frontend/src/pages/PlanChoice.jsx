import { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Context } from "../context/context";
import { EASE, SignInGate } from "../components/ui";
import Logo from "../components/Logo";
import hero from "../assets/photos/hero.webp";
import pullup from "../assets/photos/pullup.webp";

const Option = ({ image, position, title, text, points, cta, onClick, delay }) => {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={reduce ? false : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE, delay }}
      className="group on-dark relative flex min-h-[70vh] flex-col justify-end overflow-hidden bg-ink p-6 text-left md:min-h-screen md:p-12"
    >
      <img
        src={image}
        alt=""
        width={1400}
        height={933}
        style={{ objectPosition: position }}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-ink/25" />
      <div className="relative max-w-lg">
        <h2 className="font-display text-[clamp(2.8rem,5vw,4.6rem)] font-black uppercase leading-[0.9]">{title}</h2>
        <p className="mt-4 text-lg text-white/85">{text}</p>
        <ul className="mt-5 space-y-2 text-sm text-white/80">
          {points.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="text-gold" aria-hidden="true">
                ✓
              </span>
              {p}
            </li>
          ))}
        </ul>
        <span className="mt-8 inline-flex items-center gap-2 rounded-md bg-gold px-7 py-4 text-sm font-bold uppercase tracking-wider text-ink transition-transform duration-200 group-hover:-translate-y-0.5 group-active:translate-y-0">
          {cta} →
        </span>
      </div>
    </motion.button>
  );
};

const PlanChoice = () => {
  const { token, setdetailsfilled } = useContext(Context);
  const navigate = useNavigate();

  if (!token) {
    return <SignInGate image={hero} title="Choose your plan." body="Sign in to build your workout plan." />;
  }

  const ai = () => {
    setdetailsfilled(true); // starts the AI plan, the Workouts page shows its progress
    navigate("/app/workouts");
  };

  return (
    <main className="relative">
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-5 md:px-10">
        <Link to="/">
          <Logo />
        </Link>
        <p className="hidden text-sm font-bold uppercase tracking-[0.25em] text-white/80 md:block">How do you want to train?</p>
        <span className="w-24" aria-hidden="true" />
      </header>

      <div className="grid md:grid-cols-2">
        <Option
          image={hero}
          position="80% 25%"
          title="Let AI build it"
          text="We write your week from your answers. You can review and change it any time."
          points={["Matched to your level and equipment", "Keeps clear of the area you want to protect", "Ready to follow today"]}
          cta="Build it for me"
          onClick={ai}
          delay={0}
        />
        <Option
          image={pullup}
          position="50% 30%"
          title="Create your own"
          text="Choose the exercises, sets and reps for every day. Then our AI coach reviews it."
          points={["Full control of each day", "AI review: what is good and what is not", "Concrete changes to make it better"]}
          cta="Start building"
          onClick={() => navigate("/app/workouts/builder")}
          delay={0.1}
        />
      </div>
    </main>
  );
};

export default PlanChoice;
