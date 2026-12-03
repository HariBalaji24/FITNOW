import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Btn } from "../ui";
import PlanNotice from "../PlanNotice";
import { Card, Ghost, Note, notify, SLOT_LABEL, itemTag, useDietApi, attempt, errorText } from "./shared";
import { SwapSheet, AvailableSheet, LogSheet } from "./Sheets";

const SOURCE = { menu: "Available in your hostel menu", menu_plus: "Hostel food plus a small addition", suggested: "Suggested for you" };
const DROPPED = { allergen: "contains something you avoid", diet: "does not match your diet", disliked: "you dislike it" };

const MealCard = ({ meal, onDone, onUndo, onSwap, onSwapMissing, onAteElse }) => {
  const done = meal.status === "eaten" || meal.status === "other";
  const empty = meal.items.length === 0;
  const hasMenu = meal.source !== "suggested";

  return (
    <li className={`on-dark rounded-2xl border bg-navy p-6 transition-opacity sm:p-7 ${done ? "border-white/10 opacity-70" : "border-white/10"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-3xl font-extrabold uppercase leading-none text-gold">{SLOT_LABEL[meal.slot]}</h3>
          {!empty && <p className="mt-2 text-sm text-white/60">{meal.status === "other" ? "You logged something else" : SOURCE[meal.source]}</p>}
        </div>
        {done && <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink">{meal.status === "other" ? "Logged" : "Eaten ✓"}</span>}
      </div>

      {empty ? (
        <p className="mt-4 text-white/75">Nothing fits your food setup for this meal yet. Add your mess menu or tell us what you ate.</p>
      ) : (
        <ul className="mt-4 grid gap-2.5">
          {meal.items.map((i, n) => (
            <li key={`${i.foodId}-${n}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="text-lg font-semibold first-letter:uppercase">{i.label}</span>
              {itemTag(i)}
            </li>
          ))}
        </ul>
      )}

      {!empty && (
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-white/10 pt-4 text-sm">
          <span className="font-semibold text-white/85">{meal.kcal} kcal · {meal.protein} g protein</span>
          {meal.allIncluded && <span className="text-white/60">Included in hostel fees</span>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1">
        {done ? (
          <Ghost onClick={onUndo}>Undo</Ghost>
        ) : (
          <>
            {!empty && <Btn onClick={onDone} className="!px-5 !py-2.5">I ate this</Btn>}
            {!empty && <Ghost onClick={onSwap}>Change this meal</Ghost>}
            {!empty && hasMenu && <Ghost onClick={onSwapMissing}>Mess doesn't have this</Ghost>}
            <Ghost onClick={onAteElse}>I ate something else</Ghost>
          </>
        )}
      </div>
    </li>
  );
};

const TodayTab = ({ goTab }) => {
  const api = useDietApi();
  const qc = useQueryClient();
  const [sheet, setSheet] = useState(null); // { kind: "swap" | "log" | "have", meal?, reason? }

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["dietToday"],
    enabled: !!api.token,
    staleTime: 30 * 1000,
    queryFn: () => api.get("/today"),
  });

  const apply = (next) => {
    qc.setQueryData(["dietToday"], (old) => ({ ...next, dropped: old?.dropped ?? [] }));
    setSheet(null);
  };

  const complete = async (meal, status) => {
    const r = await attempt(() => api.post(`/meals/${meal.id}/complete`, { status }), "Could not update that meal");
    if (r) apply(r);
  };

  const rebuild = async () => {
    const r = await attempt(() => api.post("/today/generate"), "Could not rebuild today");
    if (r) {
      qc.setQueryData(["dietToday"], r);
      notify.success("Today's meals rebuilt");
    }
  };

  if (isPending) return <p className="text-lg text-white/60" role="status">Planning your day</p>;
  if (isError) {
    return <PlanNotice title="That did not load" body={errorText(error, "We could not load today's meals.")} actions={[{ label: "Try again", onClick: refetch }]} />;
  }

  const { targets, totals, shortfall, suggestions, meals, dropped = [], setupDone } = data;
  const closed = shortfall.protein <= 0;

  return (
    <div className="grid gap-6">
      {!setupDone && (
        <PlanNotice
          title="Tell us how you eat"
          body="These meals are a guess until you add where you eat, your cooking access and your budget. It takes a minute."
          actions={[{ label: "Set up my food", onClick: () => goTab("setup") }]}
        />
      )}

      {setupDone && (
      <Card>
        <p className="text-sm font-bold uppercase tracking-wider text-white/60">Today's nutrition</p>
        <p className="mt-2 font-display text-4xl font-black leading-none sm:text-5xl">
          {targets.kcal.toLocaleString("en-IN")} kcal <span className="text-gold">·</span> {targets.protein} g protein <span className="text-2xl font-bold text-white/55">target</span>
        </p>
        <p className="mt-4 text-white/80">
          Planned so far: <strong>{totals.kcal.toLocaleString("en-IN")} kcal</strong> and <strong>{totals.protein} g protein</strong>.
        </p>
        {targets.estimated && <Note>Your target is a general estimate. Finish your profile to make it yours.</Note>}
      </Card>
      )}

      {dropped.length > 0 && (
        <p className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm text-white/75">
          Left out of your menu: {dropped.map((d) => `${d.name} (${DROPPED[d.reason] ?? d.reason})`).join(", ")}.
        </p>
      )}

      <ol className="grid gap-5">
        {meals.map((m) => (
          <MealCard
            key={m.id}
            meal={m}
            onDone={() => complete(m, "eaten")}
            onUndo={() => complete(m, "pending")}
            onSwap={() => setSheet({ kind: "swap", meal: m })}
            onSwapMissing={() => setSheet({ kind: "swap", meal: m, reason: "not_available" })}
            onAteElse={() => setSheet({ kind: "log", meal: m })}
          />
        ))}
      </ol>

      <Card>
        {!setupDone ? (
          <p className="text-white/70">Finish your food setup to see your calorie and protein targets for today.</p>
        ) : closed ? (
          <p className="text-xl font-semibold">Your protein target is covered for today. Nice.</p>
        ) : (
          <>
            <p className="text-xl font-semibold">You are approximately {shortfall.protein} g short of your protein target.</p>
            {suggestions.cheap.length > 0 ? (
              <>
                <p className="mt-4 text-sm font-bold uppercase tracking-wider text-gold">Suggested affordable fix</p>
                <ul className="mt-2 grid gap-2">
                  {suggestions.cheap.slice(0, 3).map((s) => (
                    <li key={s.foodId} className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="text-lg font-semibold">Add {s.label}</span>
                      <span className="text-sm text-white/65">{s.included ? "you have it · " : ""}+{s.protein} g protein</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-3 text-white/70">Nothing more fits your budget today. Getting close is still a good day.</p>
            )}
            {suggestions.upgrades.length > 0 && (
              <details className="mt-5 text-sm text-white/70">
                <summary className="cursor-pointer font-semibold text-white/85">Optional upgrades (you do not need these)</summary>
                <ul className="mt-2 grid gap-1.5">
                  {suggestions.upgrades.map((s) => (
                    <li key={s.foodId}>{s.label}: +{s.protein} g protein</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
          <Btn onClick={() => setSheet({ kind: "have" })} className="!px-5 !py-2.5">What do you have right now?</Btn>
          <Ghost onClick={rebuild}>Rebuild today</Ghost>
        </div>
        <Note>Food values are approximate. They are a guide, not medical advice.</Note>
      </Card>

      {sheet?.kind === "swap" && (
        <SwapSheet meal={sheet.meal} startReason={sheet.reason} onClose={() => setSheet(null)} onApplied={apply} onAteElse={() => setSheet({ kind: "log", meal: sheet.meal })} />
      )}
      {sheet?.kind === "log" && <LogSheet meal={sheet.meal} onClose={() => setSheet(null)} onApplied={apply} />}
      {sheet?.kind === "have" && <AvailableSheet meals={meals} onClose={() => setSheet(null)} onApplied={apply} />}
    </div>
  );
};

export default TodayTab;
