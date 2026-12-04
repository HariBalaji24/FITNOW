import { toList, toggleChoice } from "../lib/questions";

/* Pick-several chips. A value saved earlier that is no longer in the list still shows, selected. */
const MultiChips = ({ label, choices, value, onChange }) => {
  const picked = toList(value);
  const all = [...choices, ...picked.filter((p) => !choices.includes(p))];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2.5">
      {all.map((c) => {
        const on = picked.includes(c);
        return (
          <button
            key={c}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => onChange(toggleChoice(value, c))}
            className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 ${
              on ? "border-gold bg-gold text-ink" : "border-white/20 bg-white/[0.04] text-white hover:border-gold/70"
            }`}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
};

export default MultiChips;
