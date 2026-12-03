import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import rack from "../assets/photos/rack.webp";

export const EASE = [0.16, 1, 0.3, 1];

const btnBase =
  "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md text-sm font-bold uppercase tracking-wider transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0";

const variants = {
  gold: "bg-gold text-ink",
  light: "bg-white text-ink",
  line: "border border-white/30 text-white hover:border-gold hover:text-gold",
};

/* One button for both links and actions. */
export const Btn = ({ to, variant = "gold", className = "", children, ...rest }) => {
  const cls = `${btnBase} ${variants[variant]} ${className}`;
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
};

/* Fades and lifts in once, never on a loop. */
export const Rise = ({ children, delay = 0, className = "", as = "div", ...rest }) => {
  const reduce = useReducedMotion();
  const Tag = motion[as];
  return (
    <Tag
      initial={reduce ? false : { opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE, delay }}
      className={className}
      {...rest}
    >
      {children}
    </Tag>
  );
};

/* Placeholder shapes shown while a page loads, so the layout does not jump. */
export const Skeleton = ({ className = "" }) => <div aria-hidden="true" className={`animate-pulse rounded-xl bg-white/10 ${className}`} />;

export const PageSkeleton = ({ label = "Loading", rows = 3, title = true }) => (
  <div role="status" aria-live="polite">
    {title && <Skeleton className="h-12 w-2/3 max-w-md" />}
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-40" />
      ))}
    </div>
    <span className="sr-only">{label}</span>
  </div>
);

/* Standard page wrapper. Pages with a PageHero above them pass `flush`. */
export const Page = ({ children, className = "", flush = false }) => (
  <main id="main" tabIndex={-1} className={`outline-none mx-auto min-h-[60vh] w-full max-w-6xl px-5 pb-24 md:px-10 ${flush ? "pt-12" : "pt-28 md:pt-36"} ${className}`}>
    {children}
  </main>
);

/* A photograph shown whole at its own proportions, never cropped. It zooms a touch on hover. */
export const PhotoFrame = ({ src, className = "", fit = "58svh" }) => {
  const reduce = useReducedMotion();
  return (
    <motion.figure
      initial={reduce ? false : { opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1, ease: EASE }}
      className={`group w-fit max-w-full overflow-hidden rounded-2xl border border-white/10 bg-navy ${className}`}
    >
      <img
        src={src}
        alt=""
        style={{ maxHeight: `min(${fit}, 640px)` }}
        className="block h-auto w-auto max-w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]"
      />
    </motion.figure>
  );
};

/* Top of every page: the words on the left, the whole photograph on the right.
   The text never sits on the picture, and on a phone the text comes first. */
export const PageHero = ({ image, title, sub, eyebrow, children, compact = false, stats }) =>
  compact ? (
    <CompactHero title={title} sub={sub} eyebrow={eyebrow} stats={stats}>
      {children}
    </CompactHero>
  ) : (
  <PhotoHero image={image} title={title} sub={sub} eyebrow={eyebrow}>
    {children}
  </PhotoHero>
  );

/* Once a page has real data the photo steps aside: a slim header with the headline numbers. */
const CompactHero = ({ title, sub, eyebrow, children, stats }) => (
  <header className="relative overflow-hidden border-b border-white/10 pt-16">
    <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
    <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 py-9 md:px-10 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <Rise as="p" className="mb-3 text-sm font-bold uppercase tracking-[0.25em] text-gold">
            {eyebrow}
          </Rise>
        )}
        <Rise as="h1" className="font-display text-[clamp(2.5rem,5vw,4rem)] font-black uppercase leading-[0.9]">
          {title}
        </Rise>
        {sub && (
          <Rise as="p" delay={0.1} className="mt-3 max-w-xl text-base text-white/70">
            {sub}
          </Rise>
        )}
        {children && (
          <Rise delay={0.18} className="mt-6 flex flex-wrap gap-3">
            {children}
          </Rise>
        )}
      </div>
      {stats?.length > 0 && (
        <Rise delay={0.15} as="dl" className="on-dark grid shrink-0 auto-cols-fr grid-flow-col divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-navy">
          {stats.map(([label, value]) => (
            <div key={label} className="px-5 py-4 text-center sm:px-7">
              <dd className="font-display text-4xl font-black leading-none text-gold sm:text-5xl">{value}</dd>
              <dt className="mt-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">{label}</dt>
            </div>
          ))}
        </Rise>
      )}
    </div>
  </header>
);

const PhotoHero = ({ image, title, sub, eyebrow, children }) => (
  <header className="border-b border-white/10 pt-16">
    <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 py-10 md:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:py-12">
      <div>
        {eyebrow && (
          <Rise as="p" className="mb-4 text-sm font-bold uppercase tracking-[0.25em] text-gold">
            {eyebrow}
          </Rise>
        )}
        <Rise as="h1" className="font-display text-[clamp(3rem,6.5vw,5.75rem)] font-black uppercase leading-[0.88]">
          {title}
        </Rise>
        {sub && (
          <Rise as="p" delay={0.12} className="mt-5 max-w-md text-lg text-white/75">
            {sub}
          </Rise>
        )}
        {children && (
          <Rise delay={0.2} className="mt-8 flex flex-wrap gap-3">
            {children}
          </Rise>
        )}
      </div>
      <PhotoFrame src={image} className="lg:justify-self-end" />
    </div>
  </header>
);

/* Shown by every signed-in-only page when there is no token. */
export const SignInGate = ({ title, body, image = rack, cta = "Sign in", preview = null }) => (
  <main className="pt-16">
    <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 py-12 md:px-10 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
      <div>
        <Rise as="h1" className="font-display text-[clamp(3rem,6.5vw,5.75rem)] font-black uppercase leading-[0.88]">
          {title}
        </Rise>
        <Rise as="p" delay={0.1} className="mt-6 max-w-md text-lg text-white/75">
          {body}
        </Rise>
        <Rise delay={0.2} className="mt-9">
          <Btn to="/signin">{cta}</Btn>
        </Rise>
      </div>
      <PhotoFrame src={image} fit="66svh" className="lg:justify-self-end" />
    </div>
    {preview && <div className="mx-auto w-full max-w-6xl px-5 pb-20 md:px-10">{preview}</div>}
  </main>
);

/* Waiting state while a plan is generated. */
export const Generating = ({ title, body }) => (
  <div className="flex min-h-[55vh] flex-col justify-center" role="status">
    <h2 className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-black uppercase leading-[0.9]">
      {title}
    </h2>
    <p className="mt-4 max-w-lg text-lg text-white/75">{body}</p>
    <div className="mt-8 h-1.5 w-full max-w-md overflow-hidden bg-white/15">
      <div className="fn-sweep h-full w-2/5 bg-gold" />
    </div>
  </div>
);
