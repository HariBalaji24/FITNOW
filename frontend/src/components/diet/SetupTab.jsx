import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Btn } from "../ui";
import { Card, Choice, Ghost, Tag, Note, notify, usePrefs, useFoods, useDietApi, attempt } from "./shared";

const SOURCES = [
  ["hostel_mess", "Hostel mess"],
  ["canteen", "College or office canteen"],
  ["home", "Cook at home"],
  ["restaurant", "Order from restaurants"],
  ["mixed", "A combination of these"],
];
const ACCESS = [
  ["none", "No cooking access"],
  ["kettle", "Kettle only"],
  ["induction", "Induction stove"],
  ["microwave", "Microwave"],
  ["kitchen", "Full kitchen"],
];
const BUDGETS = [
  ["b1", "₹100–₹150 a day", 150],
  ["b2", "₹150–₹250 a day", 250],
  ["b3", "₹250–₹400 a day", 400],
  ["custom", "Custom amount", null],
  ["included", "Use mostly food already included in my hostel fees", null],
];
const DIETS = [
  ["vegan", "Vegan"],
  ["vegetarian", "Vegetarian"],
  ["eggetarian", "Eggetarian"],
  ["non_vegetarian", "Non-vegetarian"],
];
const REGIONS = [
  ["", "No preference"],
  ["south", "South Indian"],
  ["north", "North Indian"],
];
const ALLERGIES = ["Peanuts", "Tree nuts", "Dairy", "Eggs", "Gluten", "Soy", "Fish", "Shellfish", "Sesame"];
const EXTRA = [0, 25, 50, 100];

const budgetFrom = (p) => {
  if (p.use_included_food) return "included";
  if (p.daily_budget == null) return null;
  return BUDGETS.find(([, , v]) => v === p.daily_budget)?.[0] ?? "custom";
};

const Q = ({ n, title, hint, children }) => (
  <Card>
    <h3 className="font-display text-3xl font-extrabold uppercase leading-none">
      <span className="mr-3 text-gold">{n}</span>
      {title}
    </h3>
    {hint && <p className="mt-2 text-sm text-white/60">{hint}</p>}
    <div className="mt-5">{children}</div>
  </Card>
);

/* A short list of words the person types, shown as removable chips. */
const WordList = ({ label, words, onChange, placeholder }) => {
  const [v, setV] = useState("");
  const add = () => {
    const t = v.trim();
    if (t && !words.some((w) => w.toLowerCase() === t.toLowerCase())) onChange([...words, t]);
    setV("");
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {words.map((w) => (
          <span key={w} className="flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.04] py-1 pl-3 pr-1 text-sm font-semibold">
            {w}
            <Ghost onClick={() => onChange(words.filter((x) => x !== w))} aria-label={`Remove ${w}`} className="!px-2 !py-1">×</Ghost>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={label} className="fn-field" />
        <Ghost type="submit">Add</Ghost>
      </form>
    </div>
  );
};

/* One survival food: what it is, what it costs near you, and whether you can buy it. */
const SurvivalFood = ({ f, buy, onToggle }) => {
  const needs = !f.requires_cooking ? "No cooking" : f.required_equipment.includes("kettle") ? "Kettle is enough" : "Needs heat";
  const diet = { vegan: "Vegan", vegetarian: "Veg", eggetarian: "Egg", non_vegetarian: "Non-veg" }[f.diet_type];
  return (
    <li className={`rounded-xl border p-4 transition ${buy ? "border-gold bg-gold/[0.06]" : "border-white/10 bg-white/[0.03]"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{f.name}</p>
          <p className="text-xs text-white/55">1 {f.serving_name} · {f.calories} kcal · {f.protein} g protein</p>
        </div>
        <Choice role="checkbox" on={buy} onClick={onToggle} aria-label={`Can you buy ${f.name}?`} className="shrink-0 !min-h-11 !px-3 !py-1.5 !text-xs">
          {buy ? "I can buy this" : "Can you buy it?"}
        </Choice>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Tag>{diet}</Tag>
        <Tag>{needs}</Tag>
        {f.shelf_life_days && <Tag>{f.shelf_life_days === 1 ? "Buy fresh" : `Keeps ${f.shelf_life_days} days`}</Tag>}
        {f.requires_refrigeration && <Tag tone="warn">Needs a fridge</Tag>}
        {f.common_allergens.map((a) => <Tag key={a} tone="warn">{a.replace("_", " ")}</Tag>)}
      </div>
    </li>
  );
};

const SetupTab = ({ onSaved }) => {
  const api = useDietApi();
  const qc = useQueryClient();
  const prefs = usePrefs();
  const foods = useFoods();
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = prefs.data;
    if (!p || f) return;
    setF({
      meal_source: p.configured ? p.meal_source : null,
      budget: p.configured ? budgetFrom(p) : null,
      custom: p.daily_budget != null && budgetFrom(p) === "custom" ? String(p.daily_budget) : "",
      additional: p.additional_budget != null ? String(p.additional_budget) : "",
      cooking_access: p.configured ? p.cooking_access : [],
      refrigerator_available: !!p.refrigerator_available && p.configured,
      // Nothing is pre-ticked until the person has saved a setup of their own
      diet_type: p.configured ? p.diet_type : null,
      allergies: p.configured ? p.allergies ?? [] : [],
      disliked_foods: p.disliked_foods ?? [],
      preferred_region: p.preferred_region ?? "",
      buyable_foods: p.buyable_foods ?? [],
    });
  }, [prefs.data, f]);

  if (prefs.isPending || !f) return <p className="text-lg text-white/60" role="status">Loading your food setup</p>;

  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const toggleIn = (key, v) => set({ [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] });
  const pickAccess = (v) => set({ cooking_access: v === "none" ? (f.cooking_access.includes("none") ? [] : ["none"]) : (f.cooking_access.includes(v) ? f.cooking_access.filter((x) => x !== v) : [...f.cooking_access.filter((x) => x !== "none"), v]) });
  const showExtra = f.budget === "included" || ["hostel_mess", "canteen", "mixed"].includes(f.meal_source);

  const missing = [!f.meal_source && "where you eat", f.cooking_access.length === 0 && "your cooking access", !f.budget && "a budget", !f.diet_type && "your diet", f.budget === "custom" && !(Number(f.custom) > 0) && "your custom amount"].filter(Boolean);

  const save = async () => {
    if (missing.length) return notify.error(`Still needed: ${missing.join(", ")}`);
    setBusy(true);
    const preset = BUDGETS.find(([k]) => k === f.budget)?.[2];
    const body = {
      meal_source: f.meal_source,
      use_included_food: f.budget === "included",
      daily_budget: f.budget === "included" ? null : f.budget === "custom" ? Number(f.custom) : preset,
      additional_budget: showExtra && f.additional !== "" ? Number(f.additional) : null,
      cooking_access: f.cooking_access,
      refrigerator_available: f.refrigerator_available,
      diet_type: f.diet_type,
      allergies: f.allergies,
      disliked_foods: f.disliked_foods,
      preferred_region: f.preferred_region,
      buyable_foods: f.buyable_foods,
    };
    const r = await attempt(() => api.put("/preferences", body), "Could not save your food setup");
    if (r) {
      qc.setQueryData(["dietPrefs"], r);
      const t = await attempt(() => api.post("/today/generate"), "Saved, but today's meals could not be rebuilt");
      if (t) qc.setQueryData(["dietToday"], t);
      notify.success("Food setup saved");
      onSaved();
    }
    setBusy(false);
  };

  const survival = (foods.data ?? []).filter((x) => x.hostel_friendly);

  return (
    <div className="grid gap-6">
      <p className="max-w-2xl text-white/75">The more we know about how you really eat, the less you have to change. Every question changes what we suggest.</p>

      <Q n="1" title="Where do you usually eat?">
        <div role="radiogroup" aria-label="Where you usually eat" className="flex flex-wrap gap-2.5">
          {SOURCES.map(([k, t]) => <Choice key={k} on={f.meal_source === k} onClick={() => set({ meal_source: k })}>{t}</Choice>)}
        </div>
      </Q>

      <Q n="2" title="What cooking access do you have?" hint="Pick all that apply. We never suggest food you cannot make.">
        <div role="group" aria-label="Cooking access" className="flex flex-wrap gap-2.5">
          {ACCESS.map(([k, t]) => <Choice key={k} role="checkbox" on={f.cooking_access.includes(k)} onClick={() => pickAccess(k)}>{t}</Choice>)}
        </div>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm font-semibold">
          <input type="checkbox" checked={f.refrigerator_available} onChange={(e) => set({ refrigerator_available: e.target.checked })} className="size-5 accent-[#c6f432]" />
          I have a fridge I can use
        </label>
      </Q>

      <Q n="3" title="What is your food budget?" hint="Hostel students: choose the last option and we will only suggest small extras on top of your mess food.">
        <div role="radiogroup" aria-label="Food budget" className="flex flex-wrap gap-2.5">
          {BUDGETS.map(([k, t]) => <Choice key={k} on={f.budget === k} onClick={() => set({ budget: k })}>{t}</Choice>)}
        </div>
        {f.budget === "custom" && (
          <label className="mt-5 flex items-center gap-2 text-lg font-semibold">
            ₹<input type="number" min="1" inputMode="numeric" value={f.custom} onChange={(e) => set({ custom: e.target.value })} aria-label="Daily food budget in rupees" className="fn-field !w-32" /> a day
          </label>
        )}
        {showExtra && (
          <div className="mt-6">
            <p className="text-sm font-semibold">How much extra can you spend each day on top of mess food?</p>
            <div role="radiogroup" aria-label="Extra daily spend" className="mt-3 flex flex-wrap items-center gap-2.5">
              {EXTRA.map((n) => <Choice key={n} on={f.additional === String(n)} onClick={() => set({ additional: String(n) })}>{n === 0 ? "Nothing" : `₹${n}`}</Choice>)}
              <label className="flex items-center gap-1 text-sm">
                or ₹<input type="number" min="0" inputMode="numeric" value={f.additional} onChange={(e) => set({ additional: e.target.value })} aria-label="Extra daily spend in rupees" className="w-20 rounded border border-white/25 bg-transparent px-2 py-1.5 text-white" />
              </label>
            </div>
            <Note>We never go over this. If it is not enough to hit your protein, we say so rather than push you to spend more.</Note>
          </div>
        )}
      </Q>

      <Q n="4" title="Your diet">
        <div role="radiogroup" aria-label="Diet type" className="flex flex-wrap gap-2.5">
          {DIETS.map(([k, t]) => <Choice key={k} on={f.diet_type === k} onClick={() => set({ diet_type: k })}>{t}</Choice>)}
        </div>
        <p className="mb-3 mt-6 text-sm font-semibold">Allergies</p>
        <div role="group" aria-label="Allergies" className="flex flex-wrap gap-2.5">
          {[...ALLERGIES, ...f.allergies.filter((a) => !ALLERGIES.some((x) => x.toLowerCase() === a.toLowerCase()))].map((a) => {
            const on = f.allergies.some((x) => x.toLowerCase() === a.toLowerCase());
            return <Choice key={a} role="checkbox" on={on} onClick={() => set({ allergies: on ? f.allergies.filter((x) => x.toLowerCase() !== a.toLowerCase()) : [...f.allergies, a] })}>{a}</Choice>;
          })}
        </div>
        <p className="mb-3 mt-6 text-sm font-semibold">Foods you dislike</p>
        <WordList label="Add a disliked food" words={f.disliked_foods} onChange={(w) => set({ disliked_foods: w })} placeholder="Oats, curd rice…" />
        <p className="mb-3 mt-6 text-sm font-semibold">Regional food you prefer</p>
        <div role="radiogroup" aria-label="Regional preference" className="flex flex-wrap gap-2.5">
          {REGIONS.map(([k, t]) => <Choice key={k || "any"} on={f.preferred_region === k} onClick={() => set({ preferred_region: k })}>{t}</Choice>)}
        </div>
      </Q>

      <Q n="5" title="Hostel survival foods" hint="Cheap foods that need little or no cooking. Tick what you can buy.">
        {foods.isPending ? (
          <p className="text-white/60" role="status">Loading foods</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {survival.map((x) => (
              <SurvivalFood key={x.id} f={x} buy={f.buyable_foods.includes(x.id)} onToggle={() => toggleIn("buyable_foods", x.id)} />
            ))}
          </ul>
        )}
      </Q>

      <div className="flex flex-wrap items-center gap-4">
        <Btn onClick={save} disabled={busy}>{busy ? "Saving…" : "Save food setup"}</Btn>
        {missing.length > 0 && <span className="text-sm text-white/60">Still needed: {missing.join(", ")}</span>}
      </div>
    </div>
  );
};

export default SetupTab;
