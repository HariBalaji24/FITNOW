import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/* Accessible custom dropdown. options: [{ value, label, hint? }]. Arrow keys, Enter, Esc and type-ahead work. */
const Dropdown = ({ label, value, options, onChange, placeholder = "Choose", className = "" }) => {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (o) => {
    onChange(o.value);
    setOpen(false);
  };

  const onKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) show();
      else pick(options[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key.length === 1) {
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) { if (!open) setOpen(true); setActive(i); }
    }
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      {label && <span id={`${uid}-l`} className="text-xs font-semibold text-white/60">{label}</span>}
      <button
        type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open}
        aria-controls={`${uid}-list`} aria-labelledby={label ? `${uid}-l` : undefined}
        aria-activedescendant={open ? `${uid}-o${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
        className={`mt-1 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border bg-white/5 px-4 text-left font-semibold transition-colors hover:border-gold focus-visible:border-gold focus-visible:outline-none ${
          open ? "border-gold" : "border-white/20"
        }`}
      >
        <span className={selected ? "" : "text-white/50"}>{selected ? selected.label : placeholder}</span>
        <motion.svg animate={{ rotate: open ? 180 : 0 }} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#c6f432" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 4.5l5 5 5-5" />
        </motion.svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={`${uid}-list`} role="listbox" aria-label={label}
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-x-0 top-full z-30 mt-2 max-h-72 overflow-auto rounded-xl border border-gold/50 bg-page p-1.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,.8)]"
          >
            {options.map((o, i) => (
              <li
                key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={o.value === value}
                onClick={() => pick(o)} onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 ${
                  i === active ? "bg-gold/15 text-gold" : ""
                } ${o.value === value ? "font-bold" : ""}`}
              >
                <span>{o.label}</span>
                {o.hint && <span className="text-xs text-white/50">{o.hint}</span>}
                {o.value === value && <span aria-hidden="true" className="text-gold">✓</span>}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dropdown;
