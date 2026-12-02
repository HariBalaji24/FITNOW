import { Btn } from "./ui";

/* A plain message panel for the states where there is no plan to show:
   profile missing, no plan chosen yet, or a build that failed. */
const PlanNotice = ({ title, body, actions = [] }) => (
  <div className="on-dark max-w-2xl rounded-2xl border border-white/10 bg-navy p-7" role="status">
    <h2 className="font-display text-4xl font-extrabold uppercase">{title}</h2>
    <p className="mt-3 text-white/70">{body}</p>
    {actions.length > 0 && (
      <div className="mt-6 flex flex-wrap gap-3">
        {actions.map((a) => (
          <Btn key={a.label} to={a.to} onClick={a.onClick} variant={a.variant}>
            {a.label}
          </Btn>
        ))}
      </div>
    )}
  </div>
);

export default PlanNotice;
