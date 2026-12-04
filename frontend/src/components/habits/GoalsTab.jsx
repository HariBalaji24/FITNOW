import { useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { Btn, PanelSkeleton } from "../ui";

const Switch = ({ checked, onChange, label, hint }) => (
  <label className="flex cursor-pointer items-start justify-between gap-6 py-4">
    <span>
      <span className="block font-semibold">{label}</span>
      {hint && <span className="mt-1 block max-w-md text-sm text-white/60">{hint}</span>}
    </span>
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span
      aria-hidden="true"
      className="relative mt-1 h-7 w-12 shrink-0 rounded-full bg-white/20 transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-gold peer-checked:after:translate-x-5 peer-checked:after:bg-ink peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold"
    />
  </label>
);

const GoalsTab = () => {
  const { id, token, url, streak, refreshStreak } = useContext(Context);
  const [prefs, setPrefs] = useState(null);
  const [saving, setSaving] = useState(false);
  const supported = typeof Notification !== "undefined";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "your local time";

  useEffect(() => {
    if (!id) return;
    axios
      .get(`${url}/prefs/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => setPrefs({ ...r.data, weekly_goal: r.data.weekly_goal ?? streak?.goal ?? 4 }))
      .catch(() => toast.error("Could not load settings"));
    // streak.goal only seeds the default, so it should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token, url]);

  if (!prefs) return <PanelSkeleton label="Loading goals" rows={2} />;

  const set = (patch) => setPrefs((p) => ({ ...p, ...patch }));

  const toggleBrowser = async (on) => {
    if (!on) return set({ reminder_enabled: false });
    if (!supported) return toast.error("This browser does not support notifications");
    const result = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (result !== "granted") return toast.error("Notifications are blocked. Allow them in your browser's site settings.");
    set({ reminder_enabled: true });
  };

  const save = async () => {
    setSaving(true);
    try {
      await axios.put(`${url}/prefs/${id}`, { ...prefs, reminder_tz: zone }, { headers: { Authorization: `Bearer ${token}` } });
      window.dispatchEvent(new Event("fn-prefs"));
      toast.success("Saved");
      refreshStreak();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="on-dark rounded-2xl border border-white/10 bg-navy p-6" aria-labelledby="goal-h">
        <h2 id="goal-h" className="font-display text-4xl font-black uppercase leading-none">Weekly goal</h2>
        <p className="mt-2 text-sm text-white/65">How many days a week do you want to train?</p>
        <div className="mt-6 flex items-center gap-5">
          <button
            onClick={() => set({ weekly_goal: Math.max(1, prefs.weekly_goal - 1) })}
            disabled={prefs.weekly_goal <= 1}
            aria-label="One day fewer"
            className="flex h-12 w-12 items-center justify-center rounded-md border border-white/30 text-2xl font-bold hover:border-gold hover:text-gold disabled:opacity-40"
          >
            −
          </button>
          <p className="font-display text-7xl font-black leading-none text-gold" aria-live="polite">
            {prefs.weekly_goal}
            <span className="ml-2 text-2xl font-extrabold uppercase text-white/60">days</span>
          </p>
          <button
            onClick={() => set({ weekly_goal: Math.min(7, prefs.weekly_goal + 1) })}
            disabled={prefs.weekly_goal >= 7}
            aria-label="One day more"
            className="flex h-12 w-12 items-center justify-center rounded-md border border-white/30 text-2xl font-bold hover:border-gold hover:text-gold disabled:opacity-40"
          >
            +
          </button>
        </div>
      </section>

      <section className="on-dark rounded-2xl border border-white/10 bg-navy p-6" aria-labelledby="rem-h">
        <h2 id="rem-h" className="font-display text-4xl font-black uppercase leading-none">Reminders</h2>
        <label className="mt-4 block text-xs font-bold uppercase tracking-wider text-white/60">
          Remind me at ({zone})
          <input type="time" className="fn-field mt-1 max-w-40" value={prefs.reminder_time} onChange={(e) => set({ reminder_time: e.target.value })} required />
        </label>
        <div className="mt-2 divide-y divide-white/10">
          <Switch
            checked={prefs.reminder_enabled}
            onChange={toggleBrowser}
            label="Browser notification"
            hint="Pops up at your time if you have not trained yet. Works while FitNow is open in a tab."
          />
          <Switch
            checked={prefs.email_enabled}
            onChange={(v) => set({ email_enabled: v })}
            label="Email reminder"
            hint="Sent to your account email at your time if you have not trained yet. Works when the site is closed."
          />
        </div>
      </section>

      <div className="lg:col-span-2">
        <Btn onClick={save} disabled={saving}>
          {saving ? "Saving" : "Save changes"}
        </Btn>
      </div>
    </div>
  );
};

export default GoalsTab;
