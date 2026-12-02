import { useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate, Btn, Rise } from "../components/ui";
import { pages, numeric, bmiLabel } from "../lib/questions";
import MultiChips from "../components/MultiChips";
import tattoo from "../assets/photos/tattoo.webp";

/* Every question the wizard asks, grouped for the profile cards. */
const fieldMap = Object.fromEntries(pages.flatMap((p) => p.fields.map((f) => [f.name, f])));

const sections = [
  { title: "Body", names: ["age", "gender", "height", "weight", "targetweight", "condition", "injury"] },
  { title: "Training", names: ["experience", "location", "equipment", "frequency", "duration"] },
  { title: "Goal", names: ["goal", "activity"] },
  { title: "Food", names: ["diet", "meal", "allergy"] },
];

const suffix = { height: " cm", weight: " kg", targetweight: " kg", age: " years", duration: " min", frequency: " days a week" };

const emptyForm = Object.fromEntries(
  ["firstname", "secondname", "bmi", ...sections.flatMap((s) => s.names)].map((n) => [n, ""])
);

/* Normal range is 18.5 to 25. The track runs from BMI 15 to 35. */
const gaugePos = (b) => Math.min(100, Math.max(0, ((b - 15) / 20) * 100));

const Profile = () => {
  const { id, token, url, refreshDetails } = useContext(Context);

  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!id || !token) {
      setLoading(false);
      return;
    }
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${url}/userdetails/${id}`);
        const data = res.data || {};
        setSaved(data);
        setForm((prev) => ({ ...prev, ...data }));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [id, token, url]);

  useEffect(() => {
    if (form.height && form.weight) {
      const h = Number(form.height) / 100;
      setForm((prev) => ({ ...prev, bmi: (Number(form.weight) / (h * h)).toFixed(2) }));
    }
  }, [form.height, form.weight]);

  const handleChange = (name, value) =>
    setForm((prev) => ({ ...prev, [name]: numeric.includes(name) && value !== "" ? Number(value) : value }));

  const saveChanges = async () => {
    try {
      setLoading(true);
      const r = await axios.put(`${url}/updateuser/${id}`, form);
      const fresh = r.data.user || form;
      setSaved(fresh);
      setForm((prev) => ({ ...prev, ...fresh }));
      setEditMode(false);
      refreshDetails(); // so plans built later use the new answers
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save your profile");
    } finally {
      setLoading(false);
    }
  };

  const cancel = () => {
    setForm((prev) => ({ ...prev, ...saved }));
    setEditMode(false);
  };

  if (!token) {
    return (
      <SignInGate
        image={tattoo}
        title="Your profile."
        body="Sign in to see and edit the details your workouts and meals are built from."
      />
    );
  }

  if (loading) {
    return (
      <Page>
        <p className="font-display text-4xl font-black uppercase text-white/60" role="status">
          Loading profile
        </p>
      </Page>
    );
  }

  if (!form.firstname) {
    return (
      <>
        <PageHero
          image={tattoo}
          eyebrow="Profile"
          title="Finish setup"
          sub="Five short pages and your workouts and meals get built. The hardest part is starting."
        >
          <Btn to="/details">Complete profile</Btn>
        </PageHero>
      </>
    );
  }

  const bmi = Number(form.bmi);
  const toGo = form.weight && form.targetweight ? Number(form.targetweight) - Number(form.weight) : null;
  const initials = `${form.firstname?.[0] ?? ""}${form.secondname?.[0] ?? ""}`.toUpperCase();

  /* Keep an older stored value selectable even if it is no longer in the list. */
  const optionsFor = (name) => {
    const list = fieldMap[name]?.choices ?? [];
    const cur = form[name];
    return cur !== "" && cur != null && !list.map(String).includes(String(cur)) ? [...list, cur] : list;
  };

  const show = (name) => {
    const v = form[name];
    return v === "" || v == null ? "–" : `${v}${suffix[name] ?? ""}`;
  };

  return (
    <>
      <PageHero
        image={tattoo}
        compact
        stats={bmi > 0 ? [["BMI", bmi.toFixed(1)], ...(toGo != null && !Number.isNaN(toGo) ? [["kg to goal", Math.abs(toGo)]] : [])] : undefined}
        title={
          <>
            {form.firstname} <span className="text-gold">{form.secondname}</span>
          </>
        }
        sub={form.goal ? `Training for ${form.goal.toLowerCase()}. Keep going.` : "Keep your details current."}
      />

      <Page flush className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start">
        {/* Summary */}
        <Rise className="rounded-2xl border border-white/10 bg-navy p-6 lg:sticky lg:top-24">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gold font-display text-3xl font-black text-ink">
              {initials}
            </span>
            <div>
              <p className="font-display text-3xl font-extrabold uppercase leading-none">
                {form.firstname} {form.secondname}
              </p>
              {form.experience && <p className="mt-1 text-sm text-white/60">{form.experience}</p>}
            </div>
          </div>

          {bmi > 0 && (
            <div className="mt-7">
              <div className="flex items-end justify-between">
                <span className="text-sm font-semibold text-white/60">BMI</span>
                <span className="text-sm font-semibold">{bmiLabel(bmi)}</span>
              </div>
              <p className="font-display text-6xl font-black leading-none text-gold">{bmi.toFixed(1)}</p>
              <div className="relative mt-4 h-2 rounded-full bg-white/10" role="img" aria-label={`BMI ${bmi.toFixed(1)}, ${bmiLabel(bmi)}`}>
                <span className="absolute inset-y-0 rounded-full bg-gold/35" style={{ left: `${gaugePos(18.5)}%`, width: `${gaugePos(25) - gaugePos(18.5)}%` }} />
                <span className="absolute top-1/2 h-4 w-1.5 -translate-y-1/2 rounded-full bg-gold" style={{ left: `calc(${gaugePos(bmi)}% - 3px)` }} />
              </div>
            </div>
          )}

          {form.weight && form.targetweight && (
            <div className="mt-7 grid grid-cols-2 gap-3 text-center">
              <p className="rounded-xl border border-white/10 py-3">
                <span className="block font-display text-3xl font-black leading-none">{form.weight}</span>
                <span className="text-xs font-semibold text-white/55">now, kg</span>
              </p>
              <p className="rounded-xl border border-gold/40 py-3">
                <span className="block font-display text-3xl font-black leading-none text-gold">{form.targetweight}</span>
                <span className="text-xs font-semibold text-white/55">goal, kg</span>
              </p>
              {toGo !== null && toGo !== 0 && (
                <p className="col-span-2 text-sm text-white/70">
                  {Math.abs(toGo).toFixed(1)} kg to {toGo < 0 ? "lose" : "gain"}
                </p>
              )}
            </div>
          )}

          <div className="mt-7 flex gap-3">
            {!editMode ? (
              <Btn className="w-full" onClick={() => setEditMode(true)}>
                Edit profile
              </Btn>
            ) : (
              <>
                <Btn variant="line" className="flex-1" onClick={cancel}>
                  Cancel
                </Btn>
                <Btn className="flex-1" onClick={saveChanges}>
                  Save
                </Btn>
              </>
            )}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-white/50">
            Changes apply to plans made from now on. Your current workout and meal plans stay as they are.
          </p>
        </Rise>

        {/* Detail cards */}
        <div className="grid gap-5 md:grid-cols-2">
          {editMode && (
            <div className="rounded-2xl border border-white/10 bg-navy p-6 md:col-span-2">
              <h2 className="font-display text-3xl font-extrabold uppercase">Name</h2>
              <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {[
                  ["firstname", "First name"],
                  ["secondname", "Last name"],
                ].map(([n, l]) => (
                  <div key={n}>
                    <label htmlFor={n} className="text-sm font-semibold text-white/60">
                      {l}
                    </label>
                    <input id={n} value={form[n] || ""} onChange={(e) => handleChange(n, e.target.value)} className="fn-field" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {sections.map((sec, i) => (
            <Rise key={sec.title} delay={0.08 + i * 0.07} className="rounded-2xl border border-white/10 bg-navy p-6 transition-colors duration-300 hover:border-white/25">
              <h2 className="font-display text-3xl font-extrabold uppercase">{sec.title}</h2>
              <dl className="mt-4 space-y-5">
                {sec.names.map((n) => {
                  const f = fieldMap[n];
                  return (
                    <div key={n}>
                      <dt>
                        <label htmlFor={n} className="text-sm font-semibold text-white/55">
                          {f.label}
                        </label>
                      </dt>
                      <dd>
                        {!editMode ? (
                          <span className="mt-0.5 block text-lg font-semibold">{show(n)}</span>
                        ) : f.multi ? (
                          <div className="mt-2">
                            <MultiChips label={f.label} choices={f.choices} value={form[n]} onChange={(v) => handleChange(n, v)} />
                          </div>
                        ) : f.choices ? (
                          <select id={n} value={form[n] ?? ""} onChange={(e) => handleChange(n, e.target.value)} className="fn-field">
                            <option value="">Select</option>
                            {optionsFor(n).map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id={n}
                            type={f.type}
                            inputMode={f.type === "number" ? "decimal" : undefined}
                            value={form[n] ?? ""}
                            onChange={(e) => handleChange(n, e.target.value)}
                            className="fn-field"
                          />
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </Rise>
          ))}
        </div>
      </Page>
    </>
  );
};

export default Profile;
