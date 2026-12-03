import { useMemo, useState } from "react";
import { Btn } from "../ui";
import { Sheet, Choice, Ghost, Note, SLOT_LABEL, useDietApi, useFoods, attempt } from "./shared";

const REASONS = [
  ["not_available", "Not available"],
  ["too_expensive", "Too expensive"],
  ["dislike", "I don't like it"],
  ["cannot_cook", "Cannot cook it"],
  ["already_ate", "I already ate something else"],
  ["allergen", "Contains an allergen"],
  ["vegetarian", "I want a vegetarian alternative"],
];

export const QUICK_FOODS = ["Rice", "Chapati", "Dal", "Sambar", "Curd", "Eggs", "Milk", "Banana", "Peanuts", "Chicken", "Paneer", "Vegetables"];

const ROLE = { cheapest: "Cheapest", available: "Easy to get", best_match: "Best nutritional match" };

/* ── Change this meal ────────────────────────────────────────────────────────────────────────────── */

export const SwapSheet = ({ meal, startReason = null, onClose, onApplied, onAteElse }) => {
  const api = useDietApi();
  const multi = meal.items.length > 1;
  const [reason, setReason] = useState(startReason);
  const [part, setPart] = useState(multi ? undefined : meal.items[0]?.foodId ?? null); // undefined = not asked yet, null = whole meal
  const [have, setHave] = useState([]);
  const [maxCost, setMaxCost] = useState("");
  const [updateMenu, setUpdateMenu] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const body = (extra = {}) => ({
    reason,
    ...(part ? { foodId: part } : {}),
    ...(have.length ? { availableFoods: have } : {}),
    ...(reason === "too_expensive" && Number(maxCost) > 0 ? { maximumAdditionalCost: Number(maxCost) } : {}),
    ...extra,
  });

  const load = async () => {
    setBusy(true);
    const r = await attempt(() => api.post(`/meals/${meal.id}/swap`, body()), "Could not find replacements");
    setBusy(false);
    if (r) setResult(r);
  };

  const use = async (alt) => {
    setBusy(true);
    const r = await attempt(() => api.post(`/meals/${meal.id}/swap`, body({ choose: { foodId: alt.foodId, qty: alt.qty }, ...(updateMenu ? { updateMenu: true } : {}) })), "Could not change that meal");
    setBusy(false);
    if (r) onApplied(r);
  };

  const pickReason = (r) => {
    if (r === "already_ate") return onAteElse();
    setReason(r);
  };

  return (
    <Sheet title="Change this meal" onClose={onClose}>
      {!reason && (
        <>
          <p className="mb-4 text-white/70">Why are you changing it? We pick replacements that still keep your day balanced.</p>
          <div role="radiogroup" aria-label="Why change this meal" className="grid gap-2.5">
            {REASONS.map(([k, t]) => (
              <Choice key={k} on={false} onClick={() => pickReason(k)} className="!py-3.5">
                {t}
              </Choice>
            ))}
          </div>
        </>
      )}

      {reason && part === undefined && (
        <>
          <p className="mb-4 text-white/70">Which part do you want to replace?</p>
          <div role="radiogroup" aria-label="Part of the meal" className="grid gap-2.5">
            {meal.items.map((i) => (
              <Choice key={i.foodId} on={false} onClick={() => setPart(i.foodId)} className="!py-3.5">
                {i.label}
              </Choice>
            ))}
            <Choice on={false} onClick={() => setPart(null)} className="!py-3.5">
              The whole meal
            </Choice>
          </div>
        </>
      )}

      {reason && part !== undefined && !result && (
        <div className="grid gap-6">
          {reason === "too_expensive" && (
            <label className="block text-sm font-semibold">
              Most you want to spend on this (optional)
              <span className="mt-2 flex items-center gap-2 text-lg">
                ₹<input type="number" min="1" inputMode="numeric" value={maxCost} onChange={(e) => setMaxCost(e.target.value)} placeholder="25" className="fn-field !w-28" />
              </span>
            </label>
          )}
          <div>
            <p className="mb-3 text-sm font-semibold">What do you have right now? (optional)</p>
            <div className="flex flex-wrap gap-2">
              {["Milk", "Eggs", "Banana", "Curd", "Bread", "Roasted chana"].map((f) => (
                <Choice key={f} role="checkbox" on={have.includes(f)} onClick={() => setHave((h) => (h.includes(f) ? h.filter((x) => x !== f) : [...h, f]))}>
                  {f}
                </Choice>
              ))}
            </div>
          </div>
          {reason === "not_available" && meal.source !== "suggested" && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm text-white/80">
              <input type="checkbox" checked={updateMenu} onChange={(e) => setUpdateMenu(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#c6f432]" />
              <span>The mess never serves this on {" "}this day. Mark it as unavailable on my menu.</span>
            </label>
          )}
          <Btn onClick={load} disabled={busy} className="justify-self-start">
            {busy ? "Finding…" : "Show replacements"}
          </Btn>
        </div>
      )}

      {result && (
        <>
          {result.original && <p className="mb-4 text-white/70">Replacing <strong className="text-white">{result.original}</strong></p>}
          {result.alternatives.length === 0 ? (
            <p className="text-white/80">Nothing fits your food setup for this. Try a bigger budget, or tell us what you have.</p>
          ) : (
            <ul className="grid gap-3">
              {result.alternatives.map((a) => (
                <li key={a.role} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gold">{ROLE[a.role]}</p>
                      <p className="text-lg font-semibold">{a.label}</p>
                      <p className="mt-1 text-sm text-white/65">{a.reason}</p>
                    </div>
                    {(a.from === "have" || a.included) && (
                      <p className="shrink-0 text-right text-xs font-bold uppercase tracking-wide text-gold">{a.from === "have" ? "You have it" : "In your mess fees"}</p>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-white/70">{a.kcal} kcal · {a.protein} g protein</span>
                  </div>
                  <Btn onClick={() => use(a)} disabled={busy} className="mt-3 !px-4 !py-2.5">
                    Use this
                  </Btn>
                </li>
              ))}
            </ul>
          )}
          <Ghost onClick={() => setResult(null)} className="mt-3 !px-0">Change my answers</Ghost>
        </>
      )}
    </Sheet>
  );
};

/* ── What do you have right now? ─────────────────────────────────────────────────────────────────── */

export const AvailableSheet = ({ meals, onClose, onApplied }) => {
  const api = useDietApi();
  const [picked, setPicked] = useState([]);
  const [extra, setExtra] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const open = meals.filter((m) => !["eaten", "other"].includes(m.status));
  const [target, setTarget] = useState(null);

  const toggle = (f) => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]));
  const addExtra = () => {
    const t = extra.trim();
    if (t && !picked.includes(t)) setPicked((p) => [...p, t]);
    setExtra("");
  };

  const build = async () => {
    setBusy(true);
    const r = await attempt(() => api.post("/build-from-available-foods", { foods: picked }), "Could not build that meal");
    setBusy(false);
    if (r) {
      setResult(r);
      setTarget((open.find((m) => m.slot === r.slot) ?? open[0])?.id ?? null);
    }
  };

  const use = async () => {
    setBusy(true);
    const r = await attempt(() => api.post(`/meals/${target}/log-alternative`, { items: result.items.map((i) => ({ foodId: i.foodId, qty: i.qty })) }), "Could not save that meal");
    setBusy(false);
    if (r) onApplied(r);
  };

  return (
    <Sheet title="What do you have right now?" onClose={onClose}>
      {!result ? (
        <>
          <p className="mb-4 text-white/70">Tap everything you can eat right now. We size the portions to what is left of your day.</p>
          <div className="flex flex-wrap gap-2.5">
            {[...QUICK_FOODS, ...picked.filter((p) => !QUICK_FOODS.includes(p))].map((f) => (
              <Choice key={f} role="checkbox" on={picked.includes(f)} onClick={() => toggle(f)}>
                {f}
              </Choice>
            ))}
          </div>
          <form
            className="mt-5 flex items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              addExtra();
            }}
          >
            <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Something else, like sprouts" aria-label="Add another food" className="fn-field" />
            <Ghost type="submit">Add</Ghost>
          </form>
          <Btn onClick={build} disabled={!picked.length || busy} className="mt-7">
            {busy ? "Building…" : "Build my meal"}
          </Btn>
        </>
      ) : (
        <>
          {result.items.length ? (
            <>
              <p className="mb-3 text-white/70">Based on your remaining target, eat:</p>
              <ul className="grid gap-2 text-xl font-semibold">
                {result.items.map((i) => (
                  <li key={i.foodId} className="flex items-center gap-3">
                    <span aria-hidden="true" className="size-2 rounded-full bg-gold" />
                    {i.label}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-white/80">
                That is about <strong className="text-white">{result.kcal} kcal</strong> and <strong className="text-white">{result.protein} g protein</strong>.
              </p>
              {result.shortBy.protein > 5 && <p className="mt-2 text-sm text-white/65">About {result.shortBy.protein} g short of this meal's protein. Eggs, curd or milk would close it.</p>}
            </>
          ) : (
            <p className="text-white/80">None of those fit your diet and allergies, so we have nothing to build with. Try adding more foods.</p>
          )}
          {result.skipped.length > 0 && (
            <p className="mt-4 text-sm text-white/60">
              Left out: {result.skipped.map((s) => `${s.name} (${s.reason})`).join(", ")}
            </p>
          )}
          <Note>{result.note}</Note>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {result.items.length > 0 && open.length > 0 && (
              <>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  Use for
                  <select value={target ?? ""} onChange={(e) => setTarget(Number(e.target.value))} className="fn-field !w-auto !py-1.5">
                    {open.map((m) => (
                      <option key={m.id} value={m.id}>{SLOT_LABEL[m.slot]}</option>
                    ))}
                  </select>
                </label>
                <Btn onClick={use} disabled={busy} className="!px-5 !py-2.5">I'll eat this</Btn>
              </>
            )}
            <Ghost onClick={() => setResult(null)}>Change foods</Ghost>
          </div>
        </>
      )}
    </Sheet>
  );
};

/* ── I ate something else ────────────────────────────────────────────────────────────────────────── */

export const LogSheet = ({ meal, onClose, onApplied }) => {
  const api = useDietApi();
  const foods = useFoods();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]); // [{ food, qty }]
  const [text, setText] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [cost, setCost] = useState("");
  const [busy, setBusy] = useState(false);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return (foods.data ?? []).filter((f) => f.name.toLowerCase().includes(s) && !rows.some((r) => r.food.id === f.id)).slice(0, 6);
  }, [q, foods.data, rows]);

  const step = (id, d) => setRows((rs) => rs.map((r) => (r.food.id === id ? { ...r, qty: Math.max(0.5, r.qty + d) } : r)));
  const total = rows.reduce((t, r) => ({ kcal: t.kcal + r.food.calories * r.qty, protein: t.protein + r.food.protein * r.qty }), { kcal: 0, protein: 0 });
  const ready = rows.length > 0 || text.trim() || Number(kcal) > 0;

  const save = async () => {
    setBusy(true);
    const body = rows.length
      ? { items: rows.map((r) => ({ foodId: r.food.id, qty: r.qty })), description: text, ...(Number(cost) > 0 ? { cost: Number(cost) } : {}) }
      : { description: text, calories: Number(kcal) || undefined, protein: Number(protein) || 0, ...(Number(cost) > 0 ? { cost: Number(cost) } : {}) };
    const r = await attempt(() => api.post(`/meals/${meal.id}/log-alternative`, body), "Could not log that meal");
    setBusy(false);
    if (r) onApplied(r);
  };

  return (
    <Sheet title="I ate something else" onClose={onClose}>
      <p className="mb-4 text-white/70">Add what you ate for {SLOT_LABEL[meal.slot].toLowerCase()}. We adjust the rest of your day.</p>

      <label className="block text-sm font-semibold">
        Find a food
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dosa, egg, banana…" className="fn-field mt-1" />
      </label>
      {matches.length > 0 && (
        <ul className="mt-2 grid gap-1.5">
          {matches.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  setRows((r) => [...r, { food: f, qty: 1 }]);
                  setQ("");
                }}
                className="flex w-full items-center justify-between rounded-lg border border-white/15 px-4 py-2.5 text-left hover:border-gold"
              >
                <span className="font-semibold">{f.name}</span>
                <span className="text-xs text-white/60">1 {f.serving_name} · {f.calories} kcal</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {rows.map(({ food, qty }) => (
            <li key={food.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] px-4 py-3">
              <span className="min-w-0 font-semibold">{food.name}<span className="ml-2 text-xs font-normal text-white/55">{food.serving_name}</span></span>
              <span className="flex items-center gap-2">
                <Ghost onClick={() => step(food.id, -0.5)} aria-label={`Less ${food.name}`} className="!px-2.5">−</Ghost>
                <span className="w-8 text-center tabular-nums">{qty}</span>
                <Ghost onClick={() => step(food.id, 0.5)} aria-label={`More ${food.name}`} className="!px-2.5">+</Ghost>
                <Ghost onClick={() => setRows((r) => r.filter((x) => x.food.id !== food.id))} aria-label={`Remove ${food.name}`} className="!px-2.5">×</Ghost>
              </span>
            </li>
          ))}
          <li className="text-sm text-white/65">About {Math.round(total.kcal)} kcal · {Math.round(total.protein)} g protein</li>
        </ul>
      )}

      {rows.length === 0 && (
        <div className="mt-6 grid gap-5">
          <p className="text-sm text-white/60">Or just tell us roughly what it was.</p>
          <label className="text-sm font-semibold">What did you eat?<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mess biryani" className="fn-field mt-1" /></label>
          <div className="grid grid-cols-2 gap-5">
            <label className="text-sm font-semibold">Calories (about)<input type="number" min="0" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} className="fn-field mt-1" /></label>
            <label className="text-sm font-semibold">Protein g (about)<input type="number" min="0" inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} className="fn-field mt-1" /></label>
          </div>
        </div>
      )}

      <label className="mt-6 block text-sm font-semibold">
        What it cost you, if anything (₹)
        <input type="number" min="0" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} className="fn-field mt-1 !w-32" />
      </label>
      <Btn onClick={save} disabled={!ready || busy} className="mt-7">
        {busy ? "Saving…" : "Save"}
      </Btn>
    </Sheet>
  );
};
