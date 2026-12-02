import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Context } from "../../context/context";
import { Generating, Rise } from "../ui";
import PlanNotice from "../PlanNotice";
import { MEAL_PHOTOS, MEAL_ALT } from "../../lib/photos";

const meals = [
  ["breakfast", "Breakfast"],
  ["snack1", "Mid-morning snack"],
  ["lunch", "Lunch"],
  ["snack2", "Evening snack"],
  ["dinner", "Dinner"],
];

/* "Idli (3 pcs — protein — ~320 kcal — carbs)" becomes a name, a detail line and a calorie number. */
const parseMeal = (text) => {
  if (!text) return { name: "–", detail: "", kcal: null };
  const t = text.replace(/\*/g, "").trim();
  const open = t.indexOf(" (");
  const name = open === -1 ? t : t.slice(0, open);
  const inside = open === -1 ? "" : t.slice(open + 2).replace(/\)\s*$/, "");
  const parts = inside.split(" — ").map((p) => p.trim()).filter(Boolean);
  const at = parts.findIndex((p) => /\d+\s*(kcal|cal)/i.test(p));
  const kcal = at > -1 ? parts[at].match(/(\d+)\s*(kcal|cal)/i)[1] : null;
  return { name, detail: parts.filter((_, i) => i !== at).join(" · "), kcal };
};

const dayName = (d) => d.dayname.replace(/\*/g, "");
const total = (d) => String(d.totalcalories).replace(/[~]|k?cal/gi, "").trim();

const mealPhoto = (key, dayIndex) => {
  if (dayIndex % 2 === 1 && key === "breakfast") return MEAL_ALT.toast;
  if (dayIndex % 2 === 1 && key === "lunch") return MEAL_ALT.salad;
  return MEAL_PHOTOS[key];
};

/* A list of days on the left, the chosen day's five meals on the right. */
const DietDays = ({ plan }) => {
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const [i, setI] = useState(() => Math.max(0, plan.findIndex((d) => dayName(d) === today)));
  const day = plan[i] ?? plan[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <div role="tablist" aria-label="Days of the week" className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:flex-col lg:overflow-visible">
        {plan.map((d, idx) => (
          <button
            key={idx}
            role="tab"
            aria-selected={idx === i}
            onClick={() => setI(idx)}
            className={`on-dark flex shrink-0 items-baseline justify-between gap-6 rounded-xl border px-4 py-3 text-left transition duration-200 hover:-translate-y-0.5 ${
              idx === i ? "border-gold bg-gold !text-ink" : "border-white/10 bg-navy hover:border-gold/70"
            }`}
          >
            <span className="font-display text-2xl font-extrabold uppercase leading-none">{dayName(d)}</span>
            <span className="hidden text-sm font-semibold opacity-70 lg:inline">{total(d)} cal</span>
          </button>
        ))}
      </div>

      <Rise key={i} role="tabpanel" className="on-dark rounded-2xl border border-white/10 bg-navy p-6 sm:p-8">
        <div className="flex items-end justify-between gap-6 border-b border-white/10 pb-5">
          <h2 className="font-display text-5xl font-black uppercase leading-none text-gold sm:text-6xl">{dayName(day)}</h2>
          <p className="text-right">
            <span className="block font-display text-5xl font-black leading-none">{total(day)}</span>
            <span className="text-sm font-semibold text-white/55">calories</span>
          </p>
        </div>
        <ol className="divide-y divide-white/10">
          {meals.map(([key, label]) => {
            const m = parseMeal(day[key]);
            return (
              <li key={key} className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-center gap-4 py-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:gap-6">
                <img src={mealPhoto(key, i)} alt="" loading="lazy" className="h-20 w-20 rounded-xl object-cover sm:h-24 sm:w-28" />
                <span>
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-gold">{label}</span>
                  <span className="block text-lg font-semibold">{m.name}</span>
                  {m.detail && <span className="mt-0.5 block text-sm text-white/65">{m.detail}</span>}
                </span>
                {m.kcal && (
                  <span className="font-display text-3xl font-extrabold leading-none sm:text-right">
                    {m.kcal}
                    <span className="ml-1 text-sm font-bold text-white/50">cal</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </Rise>
    </div>
  );
};

/* The flexible weekly plan: a reference to lean on, not something to follow to the letter. */
const PlanTab = () => {
  const { id, url, detailsStatus, dietStatus, generateDiet } = useContext(Context);

  // Cached: revisiting shows the last plan at once and re-checks in the background.
  const { data: dietplan = [], isFetched: fetched } = useQuery({
    queryKey: ["diet", id],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getdietplan/${id}`)).data,
  });

  const ready = Array.isArray(dietplan) && dietplan.length > 0 && dietStatus !== "generating";
  const idle = !ready && dietStatus !== "generating" && dietStatus !== "failed";

  return (
    <div>
      <p className="mb-8 max-w-2xl text-white/75">
        A flexible week to lean on. It is written by AI from your profile and does not know what your mess serves, so use the Today tab for what to actually eat.
      </p>

      {!ready && dietStatus === "generating" && <Generating title="Writing your meal plan" body="Your nutrition plan is being put together from your diet type, cuisine and allergies." />}

      {!ready && dietStatus === "failed" && (
        <PlanNotice title="That did not work" body="The AI could not write your meals this time. This is usually a busy moment and trying again fixes it." actions={[{ label: "Try again", onClick: generateDiet }]} />
      )}

      {idle && detailsStatus === "missing" && (
        <PlanNotice title="Finish your profile first" body="Your meals follow your diet type, cuisine and allergies. Tell us about them and the plan is written for you." actions={[{ label: "Complete profile", to: "/details" }]} />
      )}

      {idle && detailsStatus !== "missing" && (!fetched || detailsStatus === "loading") && (
        <p className="text-lg text-white/60" role="status">
          Loading your meal plan
        </p>
      )}

      {idle && fetched && detailsStatus === "ready" && (
        <PlanNotice title="Your meal plan is not made yet" body="Press the button and AI writes seven days of meals from your diet type, cuisine and allergies." actions={[{ label: "Generate my meal plan", onClick: generateDiet }]} />
      )}

      {ready && <DietDays plan={dietplan} />}
    </div>
  );
};

export default PlanTab;
