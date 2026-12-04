import { useContext, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Context } from "../context/context";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import { EASE } from "../components/ui";
import Logo from "../components/Logo";
import MultiChips from "../components/MultiChips";
import { pages, numeric, bmiLabel } from "../lib/questions";

const Chip = ({ active, children, onClick }) => (
  <button
    type="button"
    role="radio"
    aria-checked={active}
    onClick={onClick}
    className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 ${
      active
        ? "border-gold bg-gold text-ink"
        : "border-white/20 bg-white/[0.04] text-white hover:border-gold/70"
    }`}
  >
    {children}
  </button>
);

const Details = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { id, url, token, refreshDetails } = useContext(Context);
  const [currpage, setcurrpage] = useState(0);
  const [direction, setDirection] = useState(1);

  const [data, setdata] = useState({
    firstname: "",
    secondname: "",
    age: "",
    gender: "",
    height: "",
    weight: "",
    targetweight: "",
    bmi: "",
    condition: "",
    injury: "",
    experience: "",
    location: "",
    equipment: "",
    frequency: "",
    duration: "",
    goal: "",
    activity: "",
    diet: "",
    meal: "",
    allergy: "",
  });

  const page = pages[currpage];
  const last = currpage === pages.length - 1;

  // Not signed in: go sign in. Profile already saved: nothing to fill in, go home.
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!id) return;
    axios
      .get(`${url}/userdetails/${id}`)
      .then(() => navigate("/app/today"))
      .catch(() => {}); // 404 means the profile is still empty, which is why we are here
  }, [token, id, url, navigate]);

  useEffect(() => {
    if (data.height && data.weight) {
      const h = Number(data.height) / 100;
      setdata((prev) => ({ ...prev, bmi: (Number(data.weight) / (h * h)).toFixed(2) }));
    }
  }, [data.height, data.weight]);

  const validatePage = () => {
    const res = page.schema.safeParse(data);
    if (!res.success) {
      const missing = [...new Set(res.error.issues.map((i) => i.message))];
      toast.error(`Still needed: ${missing.join(", ")}`);
      return false;
    }
    return true;
  };

  const nextPage = () => {
    if (!validatePage()) return;
    setDirection(1);
    setcurrpage((p) => p + 1);
  };

  const prevPage = () => {
    setDirection(-1);
    setcurrpage((p) => p - 1);
  };

  const handleSubmit = async () => {
    if (!validatePage()) return;
    if (!id) return; // the button is disabled until the account is known
    try {
      await axios.post(`${url}/adddetails`, { ...data, userid: id });
      refreshDetails();
      toast.success("Saved", { position: "top-center" });
      setTimeout(() => navigate("/onboarding/plan"), 900);
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong. Try again.", { position: "top-center" });
      console.log(error);
    }
  };

  const handleChange = (field, value) => {
    if (numeric.includes(field)) value = value === "" ? "" : Number(value);
    setdata((prev) => ({ ...prev, [field]: value }));
  };

  const bmi = Number(data.bmi);
  const toGo = data.weight && data.targetweight ? Number(data.targetweight) - Number(data.weight) : null;

  return (
    <main className="grid min-h-screen md:grid-cols-[0.9fr_1.1fr]">
      {/* Photo panel: a different picture and line for each step */}
      <aside className="on-dark relative h-36 overflow-hidden bg-ink md:sticky md:top-0 md:h-screen">
        <AnimatePresence mode="sync">
          <motion.img
            key={page.image}
            src={page.image}
            alt=""
            initial={reduce ? false : { opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: EASE }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/20" />
        <div className="relative flex h-full items-start justify-between p-5 md:p-10">
          <Logo size="text-3xl" />
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={currpage}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="absolute inset-x-10 bottom-12 hidden font-display text-[clamp(3rem,5vw,5rem)] font-black uppercase leading-[0.9] md:block"
          >
            {page.line[0]}
            <br />
            <span className="text-gold">{page.line[1]}</span>
          </motion.p>
        </AnimatePresence>
      </aside>

      {/* Form */}
      <form
        className="flex items-center px-5 py-10 md:px-14 md:py-16"
        onSubmit={(e) => {
          e.preventDefault();
          last ? handleSubmit() : nextPage();
        }}
      >
        <div className="mx-auto w-full max-w-xl">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-gold">
            Step {currpage + 1} of {pages.length}
          </p>
          <div className="mt-3 flex gap-1.5" aria-hidden="true">
            {pages.map((_, i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                <span
                  className="block h-full origin-left rounded-full bg-gold transition-transform duration-700"
                  style={{ transform: `scaleX(${i <= currpage ? 1 : 0})` }}
                />
              </span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currpage}
              initial={reduce ? false : { opacity: 0, x: 40 * direction }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 * direction }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <h1 className="mt-8 font-display text-[clamp(3rem,6vw,4.5rem)] font-black uppercase leading-[0.9]">
                {page.title}
              </h1>
              <p className="mt-3 max-w-md text-white/70">{page.why}</p>

              <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7">
                {page.fields.map((f) =>
                  f.choices ? (
                    <fieldset key={f.name} className="col-span-2">
                      <legend className="mb-3 text-sm font-semibold text-white/60">{f.label}</legend>
                      {f.multi ? (
                        <MultiChips label={f.label} choices={f.choices} value={data[f.name]} onChange={(v) => handleChange(f.name, v)} />
                      ) : (
                        <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-2.5">
                          {f.choices.map((c) => (
                            <Chip key={c} active={data[f.name] === c} onClick={() => handleChange(f.name, c)}>
                              {f.name === "frequency" ? `${c} days` : f.name === "duration" ? `${c} min` : c}
                            </Chip>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  ) : (
                    <div key={f.name} className={f.half ? "col-span-1" : "col-span-2"}>
                      <label htmlFor={f.name} className="text-sm font-semibold text-white/60">
                        {f.label}
                      </label>
                      <div className="relative">
                        <input
                          id={f.name}
                          type={f.type}
                          inputMode={f.type === "number" ? "decimal" : undefined}
                          value={data[f.name]}
                          onChange={(e) => handleChange(f.name, e.target.value)}
                          className="fn-field"
                        />
                        {f.unit && (
                          <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-sm text-white/45">
                            {f.unit}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>

              {currpage === 1 && bmi > 0 && (
                <p className="mt-6 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/80">
                  <span className="font-display text-2xl font-black text-gold">BMI {bmi.toFixed(1)}</span>
                  <span className="ml-3">{bmiLabel(bmi)}</span>
                  {toGo !== null && toGo !== 0 && (
                    <span className="ml-3 text-white/60">
                      {Math.abs(toGo).toFixed(1)} kg to {toGo < 0 ? "lose" : "gain"} for your goal
                    </span>
                  )}
                </p>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-10 flex items-center justify-between">
            {currpage > 0 ? (
              <button
                type="button"
                onClick={prevPage}
                className="border-b-2 border-white/30 pb-0.5 font-semibold transition-colors hover:border-gold hover:text-gold"
              >
                Back
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={last && !id}
              className="rounded-md bg-gold px-8 py-3.5 text-sm font-bold uppercase tracking-wider text-ink transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {last ? (id ? "Finish →" : "Signing you in…") : "Continue →"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
};

export default Details;
