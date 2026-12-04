/* The seven day buttons. Arrow keys move between them, like any tab list. */
const DayTabs = ({ week, effective, active, setActive }) => {
  const onKeyDown = (ev) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (ev.key === "Home" || ev.key === "End") {
      ev.preventDefault();
      const to = ev.key === "Home" ? 0 : week.length - 1;
      setActive(to);
      document.getElementById(`day-tab-${to}`)?.focus();
    } else if (step) {
      ev.preventDefault();
      const to = (active + step + week.length) % week.length;
      setActive(to);
      document.getElementById(`day-tab-${to}`)?.focus();
    }
  };

  return (
    <div role="tablist" aria-label="Days" onKeyDown={onKeyDown} className="flex gap-2 overflow-x-auto pb-2">
      {week.map((d, i) => (
        <button
          key={i}
          id={`day-tab-${i}`}
          role="tab"
          aria-selected={active === i}
          aria-controls="day-panel"
          tabIndex={active === i ? 0 : -1}
          onClick={() => setActive(i)}
          className={`min-w-24 shrink-0 rounded-xl border px-4 py-3 text-left transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 ${
            active === i ? "border-gold bg-gold text-ink" : "border-white/15 bg-navy"
          }`}
        >
          <span className="block font-display text-2xl font-extrabold uppercase leading-none">Day {i + 1}</span>
          <span className={`mt-1 block text-xs font-semibold ${active === i ? "text-ink/70" : "text-white/55"}`}>
            {effective[i].rest ? "Rest" : d.focus || "Choose"}
          </span>
        </button>
      ))}
    </div>
  );
};

export default DayTabs;
