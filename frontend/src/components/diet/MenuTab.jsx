import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Btn, PanelSkeleton } from "../ui";
import { MEAL_PHOTOS } from "../../lib/photos";
import { Choice, Ghost, Note, Sheet, notify, SLOTS, SLOT_LABEL, DAYS, cap, useDietApi, useFoods, attempt } from "./shared";

const todayName = () => new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "Asia/Kolkata" }).toLowerCase();

/* Search the catalogue and tick what the mess serves. Mess-style foods come first. */
const FoodPicker = ({ slot, selected, onChange, onClose }) => {
  const foods = useFoods();
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (foods.data ?? [])
      .filter((f) => !s || f.name.toLowerCase().includes(s))
      .sort((a, b) => Number(b.mess_item) - Number(a.mess_item) || a.name.localeCompare(b.name));
  }, [foods.data, q]);

  return (
    <Sheet title={`${SLOT_LABEL[slot]} menu`} onClose={onClose}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods" aria-label="Search foods" className="fn-field mb-5" />
      {foods.isPending && <p className="text-white/60" role="status">Loading foods</p>}
      <div className="flex flex-wrap gap-2.5">
        {list.map((f) => (
          <Choice key={f.id} role="checkbox" on={selected.includes(f.id)} onClick={() => onChange(selected.includes(f.id) ? selected.filter((x) => x !== f.id) : [...selected, f.id])}>
            {f.name}
          </Choice>
        ))}
        {!foods.isPending && list.length === 0 && <p className="text-white/60">No food matches that. We add more all the time.</p>}
      </div>
      <Btn onClick={onClose} className="mt-7">Done</Btn>
    </Sheet>
  );
};

const MenuTab = () => {
  const api = useDietApi();
  const qc = useQueryClient();
  const foods = useFoods();
  const [day, setDay] = useState(todayName());
  const [draft, setDraft] = useState(null); // { breakfast: { ids, included }, ... }
  const [dirty, setDirty] = useState(false);
  const [picker, setPicker] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data, isPending } = useQuery({ queryKey: ["dietMenu"], enabled: !!api.token, queryFn: () => api.get("/hostel-menu") });
  const names = useMemo(() => new Map((foods.data ?? []).map((f) => [f.id, f.name])), [foods.data]);

  // Load the chosen day from the server, unless the person is in the middle of editing it.
  useEffect(() => {
    if (!data || dirty) return;
    const d = data.menu[day];
    setDraft(Object.fromEntries(SLOTS.map((s) => [s, { ids: d[s].map((i) => i.foodId), included: d[s].length ? d[s].every((i) => i.included_in_fees) : true }])));
  }, [data, day, dirty]);

  const edit = (slot, patch) => {
    setDraft((d) => ({ ...d, [slot]: { ...d[slot], ...patch } }));
    setDirty(true);
  };

  const entries = (d, dayName) => SLOTS.map((s) => ({ day: dayName, meal: s, foodIds: d[s].ids, included_in_fees: d[s].included }));

  const done = async (r, message) => {
    if (r) {
      setDirty(false);
      await qc.invalidateQueries({ queryKey: ["dietMenu"] });
      notify.success(message);
      // today's meals were built from the old menu
      api.post("/today/generate").then((t) => qc.setQueryData(["dietToday"], t)).catch(() => {});
    }
  };

  const save = async () => {
    setBusy(true);
    await done(await attempt(() => api.post("/hostel-menu", { entries: entries(draft, day) }), "Could not save your menu"), `${cap(day)} saved`);
    setBusy(false);
  };

  const copyAll = async () => {
    setBusy(true);
    const all = DAYS.flatMap((d) => entries(draft, d));
    await done(await attempt(() => api.post("/hostel-menu", { entries: all }), "Could not copy your menu"), `${cap(day)}'s menu copied to every day`);
    setBusy(false);
  };

  const toggleServed = async (item) => {
    const r = await attempt(() => api.patch(`/hostel-menu/${item.id}`, { availability: item.availability === "available" ? "unavailable" : "available" }), "Could not update that item");
    if (r) {
      await qc.invalidateQueries({ queryKey: ["dietMenu"] });
      api.post("/today/generate").then((t) => qc.setQueryData(["dietToday"], t)).catch(() => {});
    }
  };

  if (isPending || !draft) return <PanelSkeleton label="Loading your menu" />;
  const saved = data.menu[day];

  return (
    <div className="grid gap-4">
      <p className="text-sm text-white/75">Add what your mess usually serves. We plan your day around it and only suggest small, cheap extras.</p>

      <div role="tablist" aria-label="Day of the week" className="flex gap-2 overflow-x-auto pb-1">
        {DAYS.map((d) => (
          <button
            key={d}
            role="tab"
            aria-selected={d === day}
            onClick={() => {
              if (dirty && !window.confirm("You have unsaved changes for this day. Leave without saving?")) return;
              setDirty(false);
              setDay(d);
            }}
            className={`min-h-11 shrink-0 rounded-lg border px-4 py-2.5 text-sm font-bold uppercase tracking-wide transition ${d === day ? "border-gold bg-gold text-ink" : "border-white/20 text-white hover:border-gold/70"}`}
          >
            {d.slice(0, 3)}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {SLOTS.map((slot) => (
          <section key={slot} className="on-dark grid grid-cols-[7.5rem_minmax(0,1fr)] overflow-hidden rounded-2xl border border-white/10 bg-navy sm:grid-cols-[9rem_minmax(0,1fr)]">
            <div className="relative min-h-40 overflow-hidden bg-ink">
              <img src={MEAL_PHOTOS[slot]} alt="" aria-hidden="true" width={144} height={200} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-xl" />
              <img src={MEAL_PHOTOS[slot]} alt="" width={144} height={200} loading="lazy" className="relative h-full w-full object-contain" />
            </div>
            <div className="min-w-0 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-display text-2xl font-extrabold uppercase leading-none text-gold">{SLOT_LABEL[slot]}</h3>
                <Ghost onClick={() => setPicker(slot)} className="!min-h-9 !px-2 !py-1">{draft[slot].ids.length ? "Edit foods" : "Add foods"}</Ghost>
              </div>
              {draft[slot].ids.length === 0 ? (
                <p className="text-sm text-white/55">{slot === "snack" ? "Most messes have no snack. We will suggest one." : "Nothing added yet."}</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {draft[slot].ids.map((id) => {
                    const item = saved[slot].find((i) => i.foodId === id);
                    const off = item?.availability === "unavailable";
                    return (
                      <li key={id} className={`flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] py-1 pl-3 pr-1 text-sm font-semibold ${off ? "opacity-50" : ""}`}>
                        <span className={off ? "line-through" : ""}>{names.get(id) ?? "Food"}</span>
                        {item && !dirty && (
                          <Ghost onClick={() => toggleServed(item)} className="!px-2 !py-1 !text-xs" title="Mark as not served today">
                            {off ? "Served" : "Not today"}
                          </Ghost>
                        )}
                        <Ghost onClick={() => edit(slot, { ids: draft[slot].ids.filter((x) => x !== id) })} aria-label={`Remove ${names.get(id)}`} className="!px-2 !py-1">×</Ghost>
                      </li>
                    );
                  })}
                </ul>
              )}
              {draft[slot].ids.length > 0 && (
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm text-white/75">
                  <input type="checkbox" checked={draft[slot].included} onChange={(e) => edit(slot, { included: e.target.checked })} className="size-5 accent-[#c6f432]" />
                  Included in my hostel fees
                </label>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={save} disabled={!dirty || busy}>{busy ? "Saving…" : `Save ${cap(day)}`}</Btn>
        <Ghost onClick={copyAll} disabled={busy || dirty}>Copy {cap(day)} to every day</Ghost>
        {dirty && <span className="text-sm text-white/60">Unsaved changes</span>}
      </div>
      <Note>Photo and text import is coming. You will always confirm what we read before it is saved.</Note>

      {picker && <FoodPicker slot={picker} selected={draft[picker].ids} onChange={(ids) => edit(picker, { ids })} onClose={() => setPicker(null)} />}
    </div>
  );
};

export default MenuTab;
