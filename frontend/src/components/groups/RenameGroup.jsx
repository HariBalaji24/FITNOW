import { useState } from "react";

/* Owner-only: change the group's name in place. */
const RenameGroup = ({ name, onSave, busy }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const clean = draft.trim();
  const valid = clean.length >= 2 && clean.length <= 40 && clean !== name;

  if (!editing) {
    return (
      <button
        onClick={() => { setDraft(name); setEditing(true); }}
        className="min-h-10 rounded-md border-2 border-white/30 px-4 text-xs font-bold uppercase tracking-wider transition-colors hover:border-gold hover:text-gold"
      >
        Rename group
      </button>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    onSave(clean);
    setEditing(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="group-name" className="text-xs font-semibold text-white/60">Group name</label>
        <input
          id="group-name" value={draft} maxLength={40} autoFocus
          onChange={(e) => setDraft(e.target.value)}
          aria-invalid={clean.length > 0 && clean.length < 2}
          className="fn-field w-60"
        />
      </div>
      <button type="submit" disabled={!valid || busy} className="min-h-11 rounded-md bg-gold px-5 text-sm font-bold uppercase tracking-wider text-ink disabled:opacity-40">
        Save
      </button>
      <button type="button" onClick={() => setEditing(false)} className="min-h-11 px-2 text-sm font-semibold text-white/70 hover:text-white">
        Cancel
      </button>
      {clean.length > 0 && clean.length < 2 && <p role="alert" className="basis-full text-sm text-orange-400">Use at least 2 characters.</p>}
    </form>
  );
};

export default RenameGroup;
