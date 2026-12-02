import { Rise } from "../ui";

/* The dark panel every dashboard tile sits in. */
const Card = ({ title, right, children, className = "", delay = 0, as = "section", ...rest }) => (
  <Rise
    as={as}
    delay={delay}
    className={`on-dark relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent bg-navy p-5 md:p-6 ${className}`}
    {...rest}
  >
    {(title || right) && (
      <header className="mb-4 flex items-center justify-between gap-3">
        {title && <h2 className="font-display text-2xl font-extrabold uppercase leading-none">{title}</h2>}
        {right}
      </header>
    )}
    {children}
  </Rise>
);

export default Card;
