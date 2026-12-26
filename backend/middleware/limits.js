import rateLimit, { ipKeyGenerator } from "express-rate-limit";

const base = { standardHeaders: true, legacyHeaders: false };
const msg = (message) => ({ message });

/* Login, signup and Google sign-in: slows password guessing, per IP. */
export const authLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, limit: 20,
  message: msg("Too many attempts. Try again in a few minutes."),
});

/* Routes that call the paid AI API: per signed-in user (requireAuth/requireSelf run first). */
export const aiLimiter = rateLimit({
  ...base, windowMs: 60 * 60 * 1000, limit: 30,
  keyGenerator: (req) => `u${req.userId}`,
  message: msg("You've hit the hourly AI limit. Try again later."),
});

/* Everything else: a generous per-IP ceiling. */
export const generalLimiter = rateLimit({
  ...base, windowMs: 60 * 1000, limit: 300,
  message: msg("Too many requests. Slow down."),
});

/* Anything that changes data, per signed-in user (runs after requireAuth/requireSelf). Stops a script
   from hammering writes, and a stolen token from being used to flood the database. */
export const writeLimiter = rateLimit({
  ...base, windowMs: 60 * 1000, limit: 90,
  skip: (req) => !req.userId || ["GET", "HEAD", "OPTIONS"].includes(req.method), // signed-out writes (login) have their own limiter
  keyGenerator: (req) => (req.userId ? `w${req.userId}` : ipKeyGenerator(req.ip)),
  message: msg("Too many changes too fast. Slow down for a moment."),
});

/* The meal assistant does real work per request (it reads the catalogue and rebuilds a day). */
export const dietLimiter = rateLimit({
  ...base, windowMs: 60 * 1000, limit: 120,
  keyGenerator: (req) => `d${req.userId}`,
  message: msg("Too many meal requests. Try again in a minute."),
});
