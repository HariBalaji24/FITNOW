import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const STATE = {
  proposed: null,
  applied: { label: "Applied", cls: "text-gold" },
  undone: { label: "Undone, your plan is back as it was", cls: "text-white/60" },
  dismissed: { label: "Not applied", cls: "text-white/50" },
};

const Lines = ({ items, tone }) =>
  items.length === 0 ? null : (
    <ul className={`space-y-0.5 text-sm ${tone}`}>
      {items.map((t, i) => (
        <li key={i} className="break-words">
          {t}
        </li>
      ))}
    </ul>
  );

/* A change the coach suggests. Nothing is saved until Apply is pressed, and Apply can be undone. */
const ProposalCard = ({ proposal, url, onChange }) => {
  const [busy, setBusy] = useState(false);
  const status = proposal.status || "proposed";

  const run = async (action, next, doneMsg) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await axios.post(`${url}/aicoach/actions/${proposal.id}/${action}`);
      onChange(proposal.id, next, r.data?.kind);
      if (doneMsg) toast.success(doneMsg);
    } catch (err) {
      toast.error(err.response?.data?.message || "That did not work. Nothing was changed.");
      if (err.response?.status === 409 || err.response?.status === 410) onChange(proposal.id, "dismissed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="on-dark mt-2 max-w-[85%] rounded-2xl border border-gold/40 bg-navy p-4" role="group" aria-label="Suggested change">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Suggested change</p>
      <p className="mt-1 font-display text-2xl font-extrabold uppercase leading-tight">{proposal.title}</p>
      <p className="mt-1 text-sm text-white/75">{proposal.summary}</p>

      <div className="mt-3 space-y-3">
        {(proposal.changes || []).map((c, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-black/25 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-white/55">{c.label}</p>
            <div className={`grid gap-3 ${c.after?.length ? "sm:grid-cols-2" : ""}`}>
              <div>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-white/40">{c.after?.length ? "Now" : "Removed"}</p>
                <Lines items={c.before || []} tone="text-white/60 line-through decoration-white/25" />
              </div>
              {c.after?.length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gold">After</p>
                  <Lines items={c.after} tone="text-white" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {proposal.note && <p className="mt-2 text-xs text-white/60">{proposal.note}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {status === "proposed" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("apply", "applied", "Plan updated")}
              className="rounded-md bg-gold px-5 py-2 text-sm font-bold uppercase tracking-wider text-ink transition-transform hover:-translate-y-0.5 disabled:opacity-50"
            >
              {busy ? "Working…" : "Apply this change"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("dismiss", "dismissed")}
              className="rounded-md border border-white/20 px-4 py-2 text-sm font-semibold hover:border-white/50 disabled:opacity-50"
            >
              Not now
            </button>
          </>
        )}
        {status === "applied" && (
          <>
            <span className="text-sm font-bold uppercase tracking-wider text-gold">{STATE.applied.label}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("undo", "undone", "Change undone")}
              className="rounded-md border border-white/20 px-4 py-2 text-sm font-semibold hover:border-gold disabled:opacity-50"
            >
              Undo
            </button>
          </>
        )}
        {(status === "undone" || status === "dismissed") && <span className={`text-sm font-semibold ${STATE[status].cls}`}>{STATE[status].label}</span>}
      </div>
    </div>
  );
};

export default ProposalCard;
