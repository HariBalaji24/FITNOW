import { useContext, useEffect, useState } from "react";
import { useQuery, skipToken } from "@tanstack/react-query";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate } from "../components/ui";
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

  // Someone who has not told us how they eat starts on Food Setup, once.
  const [routed, setRouted] = useState(false);
  useEffect(() => {
    if (routed || !prefs.data) return;
    setRouted(true);
    if (!prefs.data.configured) setTab("setup");
  }, [prefs.data, routed]);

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
      <PageHero
        image={food}
        compact
        stats={targets ? [["Calories", targets.kcal.toLocaleString("en-IN")], ["Protein g", targets.protein]] : undefined}
        eyebrow="Your meals"
        title="Fuel the work"
        sub="The best meal from what you can get and afford today."
      />
      <Page flush>
        <div role="tablist" aria-label="Diet sections" className="mb-8 flex gap-2 overflow-x-auto border-b border-white/10 pb-4">
          {TABS.map(([k, t]) => (
            <button
              key={k}
              id={`diet-tab-${k}`}
              role="tab"
              aria-selected={tab === k}
              aria-controls="diet-panel"
              onClick={() => setTab(k)}
              className={`shrink-0 rounded-lg border px-5 py-2.5 text-sm font-bold uppercase tracking-wider transition ${tab === k ? "border-gold bg-gold text-ink" : "border-white/20 text-white hover:border-gold/70"}`}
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
