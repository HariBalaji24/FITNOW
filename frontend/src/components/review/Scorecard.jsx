import { motion } from "framer-motion";
import { Btn, Rise, EASE } from "../ui";
import { scoreColour, barColour } from "./style";

const Scorecard = ({ review, card, onRerun }) => (
    <Rise className={`${card} grid grid-cols-1 gap-8 md:grid-cols-[13rem_minmax(0,1fr)]`}>
      <div className="text-center">
        <div className="relative mx-auto h-44 w-44">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="9" />
            <motion.circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="var(--color-gold)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={326.7}
              initial={{ strokeDashoffset: 326.7 }}
              animate={{ strokeDashoffset: 326.7 * (1 - review.score / 100) }}
              transition={{ duration: 1.4, ease: EASE, delay: 0.2 }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-display text-6xl font-black leading-none ${scoreColour(review.score)}`}>{review.score}</span>
            <span className="text-xs font-bold uppercase tracking-wider text-white/55">out of 100</span>
          </div>
        </div>
        <p className="mt-3 font-display text-2xl font-extrabold uppercase">{review.grade}</p>
      </div>

      <div>
        {review.summary && <p className="text-lg leading-relaxed text-white/90">{review.summary}</p>}
        <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {review.categories.map((c) => (
            <li key={c.id}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold">{c.label}</span>
                <span className={`font-display text-xl font-extrabold ${scoreColour(c.score)}`}>{c.score}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className={`h-full rounded-full ${barColour(c.score)}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${c.score}%` }}
                  transition={{ duration: 1, ease: EASE, delay: 0.3 }}
                />
              </div>
              <p className="mt-1 text-xs text-white/50">{c.note}</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Btn to="/app/workouts/builder">Edit my plan</Btn>
          <Btn variant="line" onClick={onRerun}>
            Review again
          </Btn>
          <span className="text-xs text-white/45">
            {review.source === "ai" ? "Guideline checks plus AI coach advice" : "Guideline checks only (the AI coach was busy)"}
          </span>
        </div>
      </div>
    </Rise>
);

export default Scorecard;
