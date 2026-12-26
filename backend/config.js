import "dotenv/config";

/* Read once, fail loudly. Without a secret, tokens would be signed with `undefined`. */
export const JWT_SECRET = process.env.JWT_SECRET || process.env.secretkey;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  console.error("JWT_SECRET is missing or too short (use 16+ random characters). Set it in backend/.env.");
  process.exit(1);
}
if (!process.env.JWT_SECRET) console.warn("Rename `secretkey` to `JWT_SECRET` in backend/.env; the old name still works for now.");

/* Browser origins allowed to call the API. Production: the Vercel frontend. */
export const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,https://fitnow-zeta.vercel.app")
  .split(",").map((s) => s.trim()).filter(Boolean);
