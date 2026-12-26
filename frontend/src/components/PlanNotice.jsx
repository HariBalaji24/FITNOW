import { Btn } from "./ui";

/* A plain message panel for the states where there is no plan to show:
   profile missing, no plan chosen yet, or a build that failed. */
const PlanNotice = ({ title, body, actions = [] }) => (
  <div className="on-dark flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-2xl border border-white/10 bg-navy p-5 sm:p-6" role="status">
    <div className="min-w-0 flex-1 basis-80">
      <h2 className="font-display text-3xl font-extrabold uppercase leading-none">{title}</h2>
      <p className="mt-1.5 text-sm text-white/70">{body}</p>
    </div>
    {actions.length > 0 && (
      <div className="flex flex-wrap gap-3">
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
