import { Rise } from "../ui";

/* The dark panel every dashboard tile sits in. */
const Card = ({ title, right, children, className = "", delay = 0, as = "section", ...rest }) => {
  return (
    <Rise
      as={as}
      delay={delay}
      className={`on-dark relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-navy p-5 md:p-6 ${className}`}
      {...rest}
    >
      {(title || right) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {title && <h2 className="font-display text-2xl font-extrabold uppercase leading-none">{title}</h2>}
          {right && <div className="shrink-0 text-right">{right}</div>}
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </Rise>
  );
};

export default Card;
