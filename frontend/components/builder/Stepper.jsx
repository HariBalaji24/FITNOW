const Stepper = ({ label, value, onChange, min, max }) => (
  <div>
    <span className="text-xs font-semibold text-white/55">{label}</span>
    <div className="mt-1 flex items-center rounded-lg border border-white/15">
      <button
        type="button"
        aria-label={`Fewer ${label.toLowerCase()}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="h-10 w-10 text-lg font-bold transition-colors hover:text-gold"
      >
        −
      </button>
      <span className="w-8 text-center font-semibold" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label={`More ${label.toLowerCase()}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="h-10 w-10 text-lg font-bold transition-colors hover:text-gold"
      >
        +
      </button>
    </div>
  </div>
);

export default Stepper;
