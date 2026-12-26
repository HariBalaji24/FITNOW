/* FitNow mark: a lime badge with a bolt, plus a two-tone wordmark. */
export const LogoMark = ({ className = "h-9 w-9" }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#c6f432" />
    <path d="M19 4 8 18h7l-2 10 11-15h-7z" fill="#050505" />
  </svg>
);

const Logo = ({ size = "text-3xl" }) => (
  <span className="flex items-center gap-2.5" aria-label="FitNow">
    <LogoMark />
    <span className={`font-display ${size} font-black uppercase leading-none tracking-wide`}>
      Fit<span className="text-gold">Now</span>
    </span>
  </span>
);

export default Logo;
