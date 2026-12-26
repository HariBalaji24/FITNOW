import { useContext, useEffect, useRef, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Context } from "../context/context";
import Logo from "./Logo";
import { wipeCache } from "../lib/queryClient";
import { Flame } from "./habits/StreakPanel";

/* Daily essentials stay in the bar; Muscles, Rewards and AI Coach are quick-access buttons on the home page. */
const links = [
  { label: "Today", to: "/app/today" },
  { label: "Workouts", to: "/app/workouts" },
  { label: "Diet", to: "/app/nutrition" },
  { label: "Progress", to: "/app/progress" },
  { label: "Groups", to: "/app/groups" },
];

const Sun = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Moon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);
const User = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
const Out = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </svg>
);

const itemCls =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-gold focus-visible:bg-white/10";

/* Everything that used to sit loose in the bar: profile, streak, theme and sign-out. */
const useAccount = () => {
  const { streak, details } = useContext(Context);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "dark");

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("fn-theme", next);
    document.querySelector("meta[name=theme-color]")?.setAttribute("content", next === "light" ? "#f4f5ef" : "#050505");
    setTheme(next);
  };
  const logout = () => {
    wipeCache();
    localStorage.removeItem("auth-token");
    window.location.href = "/";
  };

  const first = details?.firstname || "";
  const second = details?.secondname || "";
  const name = `${first} ${second}`.trim();
  const initials = `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
  return { streak, theme, toggleTheme, logout, name, initials };
};

const MenuItems = ({ account, onDone, role }) => {
  const { streak, theme, toggleTheme, logout } = account;
  const r = role ? { role: "menuitem" } : {};
  return (
    <>
      <Link to="/app/settings/profile" onClick={onDone} className={itemCls} {...r}>
        <User /> My profile
      </Link>
      <Link to="/app/progress" onClick={onDone} className={itemCls} {...r}>
        <Flame size={18} className={streak?.current > 0 ? "text-gold" : ""} />
        <span className="flex-1">Streak</span>
        <span className={`font-bold ${streak?.current > 0 ? "text-gold" : "text-white/50"}`}>
          {streak ? `${streak.current} ${streak.current === 1 ? "session" : "sessions"}` : "–"}
        </span>
      </Link>
      <button type="button" onClick={toggleTheme} className={itemCls} {...r}>
        {theme === "dark" ? <Sun /> : <Moon />}
        <span className="flex-1">{theme === "dark" ? "Light theme" : "Dark theme"}</span>
      </button>
      <button type="button" onClick={logout} className={`${itemCls} hover:!text-orange-300`} {...r}>
        <Out /> Log out
      </button>
    </>
  );
};

/* The round profile button and its drop-down. Closes on Escape, on an outside click and on navigation. */
const ProfileMenu = ({ account }) => {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const btn = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /* Arrow keys move through the items, as in any menu. */
  const onMenuKey = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...box.current.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  return (
    <div ref={box} className="relative">
      <button
        ref={btn}
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 bg-gold/10 text-sm font-black text-gold transition-colors hover:border-gold ${
          open ? "border-gold" : "border-white/30"
        }`}
      >
        {account.initials || <User />}
        {account.streak?.current > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-black leading-none text-ink" aria-hidden="true">
            {account.streak.current}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          onKeyDown={onMenuKey}
          className="on-dark absolute right-0 top-[calc(100%+0.6rem)] z-50 w-64 rounded-2xl border border-white/15 bg-navy p-2 shadow-2xl shadow-black/50"
        >
          <div className="border-b border-white/10 px-3 pb-3 pt-2">
            <p className="truncate font-display text-2xl font-extrabold uppercase leading-none">{account.name || "Your account"}</p>
            {account.streak && <p className="mt-1 text-xs text-white/55">Level {account.streak.level ?? 1}</p>}
          </div>
          <div className="mt-2 space-y-0.5">
            <MenuItems account={account} onDone={() => setOpen(false)} role />
          </div>
        </div>
      )}
    </div>
  );
};

const Navbar = () => {
  const { token } = useContext(Context);
  const [open, setOpen] = useState(false);
  const account = useAccount();
  const { pathname } = useLocation();

  const linkCls = ({ isActive }) =>
    `border-b-2 py-1 text-[13px] font-semibold uppercase tracking-wider transition-colors ${
      isActive ? "border-gold text-white" : "border-transparent text-white/70 hover:text-white"
    }`;

  const join = (
    <Link
      to="/signup"
      className="bg-gold px-5 py-2.5 rounded-lg text-base font-bold text-ink transition-transform hover:-translate-y-0.5"
    >
      Join now
    </Link>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-page/95 backdrop-blur-none">
      <nav className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto] items-center px-5 md:px-10 lg:grid-cols-[1fr_auto_1fr]" aria-label="Main">
        <Link to="/" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <div className="hidden items-center gap-5 xl:gap-7 lg:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={(s) => linkCls({ isActive: s.isActive || (l.to === "/app/groups" && pathname.startsWith("/group/")) })}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center justify-end gap-3 lg:flex">{token ? <ProfileMenu account={account} /> : join}</div>

        <button
          className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 justify-self-end lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`h-0.5 w-6 bg-current transition-transform ${open ? "translate-y-2 rotate-45" : ""}`} />
          <span className={`h-0.5 w-6 bg-current transition-opacity ${open ? "opacity-0" : ""}`} />
          <span className={`h-0.5 w-6 bg-current transition-transform ${open ? "-translate-y-2 -rotate-45" : ""}`} />
        </button>
      </nav>

      {open && (
        <div className="flex max-h-[calc(100svh-4rem)] flex-col gap-5 overflow-y-auto border-t border-white/10 bg-page px-5 pb-8 pt-6 lg:hidden">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="font-display text-4xl font-black uppercase tracking-wide"
            >
              {l.label}
            </NavLink>
          ))}
          {token ? (
            <div className="on-dark rounded-2xl border border-white/10 bg-navy p-2">
              {account.name && <p className="px-3 pb-2 pt-2 font-display text-2xl font-extrabold uppercase leading-none">{account.name}</p>}
              <MenuItems account={account} onDone={() => setOpen(false)} />
            </div>
          ) : (
            <div onClick={() => setOpen(false)}>{join}</div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
