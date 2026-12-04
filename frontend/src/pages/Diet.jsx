import { useContext, useState } from "react";
import { useQuery, skipToken } from "@tanstack/react-query";
import { Context } from "../context/context";
import { Page, PageCover, SignInGate } from "../components/ui";
import food from "../assets/photos/food.webp";
import TodayTab from "../components/diet/TodayTab";
import MenuTab from "../components/diet/MenuTab";
import PlanTab from "../components/diet/PlanTab";
import SetupTab from "../components/diet/SetupTab";
import { usePrefs } from "../components/diet/shared";

const TABS = [
  ["today", "Today"],
  ["menu", "Mess Menu"],
  ["plan", "Plan"],
  ["setup", "Food Setup"],
];

/* Four tabs. Today is the one that matters: what to eat next, from what you can get and afford. */
const Diet = () => {
  const { token } = useContext(Context);
  const prefs = usePrefs();
  const [tab, setTab] = useState("today");

  // The page always opens on Today. Until Food Setup is saved, Today shows a setup banner
  // and the calorie and protein figures stay hidden, because they would only be a guess.
  const today = useQuery({ queryKey: ["dietToday"], queryFn: skipToken });
  const targets = today.data?.targets;

  if (!token) {
    return (
      <SignInGate
        image={food}
        title="Eat for the goal."
        body="Sign in to get meals built from your hostel mess, your budget and the cooking you can really do."
      />
    );
  }

  return (
    <>
      <PageCover image={food} position="50% 55%" eyebrow="Nutrition" title="Fuel the work" sub="The best meal from what you can get and afford today.">
        {targets && prefs.data?.configured && (
          <dl className="flex items-stretch gap-8 text-white">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-white/65">Calories</dt>
              <dd className="mt-1 font-display text-5xl font-black leading-none md:text-6xl">{targets.kcal.toLocaleString("en-IN")}</dd>
            </div>
            <div className="border-l border-white/25 pl-8">
              <dt className="text-xs font-bold uppercase tracking-wider text-white/65">Protein</dt>
              <dd className="mt-1 font-display text-5xl font-black leading-none text-gold md:text-6xl">{targets.protein}<span className="text-2xl text-white/60"> g</span></dd>
            </div>
          </dl>
        )}
      </PageCover>
      <Page flush className="!pt-4">
        <div role="tablist" aria-label="Diet sections" className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-navy p-1 sm:grid-cols-4">
          {TABS.map(([k, t]) => (
            <button
              key={k}
              id={`diet-tab-${k}`}
              role="tab"
              aria-selected={tab === k}
              aria-controls="diet-panel"
              onClick={() => setTab(k)}
              className={`min-h-11 rounded-lg px-3 font-display text-lg font-extrabold uppercase tracking-wide transition-colors ${tab === k ? "bg-gold text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div id="diet-panel" role="tabpanel" aria-labelledby={`diet-tab-${tab}`}>
          {tab === "today" && <TodayTab goTab={setTab} />}
          {tab === "menu" && <MenuTab />}
          {tab === "plan" && <PlanTab />}
          {tab === "setup" && <SetupTab onSaved={() => setTab("today")} />}
        </div>
      </Page>
    </>
  );
};

export default Diet;
