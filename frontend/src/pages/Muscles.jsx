import { useSearchParams, Link } from "react-router-dom";
import { Page, PageCover } from "../components/ui";
import pullup from "../assets/photos/pullup.webp";
import BodyViewer from "../components/muscles/BodyViewer";
import { ANATOMY, ANATOMY_GROUPS, FURTHER_READING } from "../lib/anatomy";

const Muscles = () => {
  const [params, setParams] = useSearchParams();
  const group = ANATOMY_GROUPS.includes(params.get("group")) ? params.get("group") : ANATOMY_GROUPS[0];
  const parts = ANATOMY[group];
  const focus = params.get("part");

  return (
    <>
    <PageCover image={pullup} position="50% 25%" eyebrow="Learn" title="Know your muscles" sub="Pick a muscle group to see its parts, what each one does and which exercises train it. The same list appears in the workout builder." />
    <Page flush className="!pt-4">
      <div className="grid gap-10 lg:grid-cols-[440px_1fr]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <BodyViewer group={group} partId={focus} onSelect={(id, g) => setParams({ group: g, part: id })} />
        </div>
        <div id="muscle-guide" className="scroll-mt-24">
      <div role="tablist" aria-label="Muscle group" className="mt-0 flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ANATOMY_GROUPS.map((g) => (
          <button
            key={g} role="tab" aria-selected={g === group}
            onClick={() => setParams({ group: g })}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-bold uppercase tracking-wider transition-colors ${
              g === group ? "border-gold bg-gold text-ink" : "border-white/20 text-white/80 hover:border-gold hover:text-gold"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {parts.map((p) => (
          <article
            key={p.id} id={p.id}
            className={`rounded-2xl border bg-navy p-6 ${focus === p.id ? "border-gold" : "border-white/10"}`}
          >
            <h2 className="font-display text-3xl font-extrabold uppercase text-gold">{p.name}</h2>
            <p className="mt-1 text-sm italic text-white/60">{p.muscle}</p>
            <p className="mt-3 text-white/85">{p.does}</p>
            <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-white/60">Exercises</h3>
            <ul className="mt-2 space-y-2">
              {p.exercises.map(([name, cue]) => (
                <li key={name} className="text-sm">
                  <span className="font-semibold">{name}</span>
                  <span className="text-white/65"> — {cue}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xs text-white/60">
              Source:{" "}
              {p.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && ", "}
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-2">
                    {s.title}
                  </a>
                </span>
              ))}
            </p>
          </article>
        ))}
      </div>
        </div>
      </div>

      <section className="mt-12 rounded-2xl border border-white/10 p-6">
        <h2 className="font-display text-2xl font-extrabold uppercase">Further reading</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {FURTHER_READING.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-2">{s.title}</a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-white/50">
          General education, not medical advice. If an exercise causes pain, stop and ask a qualified trainer or physio.
        </p>
      </section>

      <p className="mt-8 text-sm">
        <Link to="/app/workouts/builder" className="font-bold text-gold underline underline-offset-2">Open the workout builder →</Link>
      </p>
    </Page>
    </>
  );
};

export default Muscles;
