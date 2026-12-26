/* Small pieces shared by the plan review sections. */

/* Small numbered links to the references list, like [1][2]. */
export const Cites = ({ refs, order }) =>
  refs?.length ? (
    <span className="ml-1 inline-flex gap-1 align-middle">
      {refs.map((id) => (
        <a
          key={id}
          href={`#ref-${id}`}
          aria-label={`Reference ${order[id]}`}
          className="relative rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-bold text-gold transition-colors after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] hover:bg-gold hover:text-ink"
        >
          {order[id]}
        </a>
      ))}
    </span>
  ) : null;

export const Basis = ({ confidence }) => (
  <span className="rounded border border-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-white/60">
    {confidence === "research" ? "Research-backed" : confidence === "profile" ? "From your answers" : "Coaching practice"}
  </span>
);
