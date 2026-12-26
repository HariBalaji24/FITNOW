import crypto from "crypto";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config.js";
import { db } from "../database/database.js";

/* Every private route goes through one of these. The user always comes from the
   signed token, never from the URL or the request body. */

/* A token carries a mark of the password (or Google) sign-in it was made for. When that changes,
   every older token stops working. */
const markOf = (password) => crypto.createHash("sha256").update(password || "google").digest("hex").slice(0, 16);
const marks = new Map(); // user id -> current mark, so only a person's first request reads the database

export const makeToken = (userId, password) =>
  jwt.sign({ id: userId, v: markOf(password) }, JWT_SECRET, { algorithm: "HS256", expiresIn: "7d" });

/* Call after changing how someone signs in. Their older sessions end at once. */
export const endOldSessions = (userId, password) => marks.set(Number(userId), markOf(password));

const readUser = async (req) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return null;
  }
  const id = Number(decoded.id);
  if (!Number.isInteger(id) || id <= 0 || !decoded.v) return null;
  if (!marks.has(id)) {
    const user = (await db.query("SELECT password FROM userdetails WHERE user_id=$1", [id])).rows[0];
    if (!user) return null;
    if (!marks.has(id)) marks.set(id, markOf(user.password)); // endOldSessions may have run while we waited
  }
  return marks.get(id) === decoded.v ? id : null;
};

/* Runs before every route. Notes who is calling if the token is valid, and lets everyone through either
   way, so per-user rate limits can run before the route's own checks. */
export const identify = async (req, res, next) => {
  const id = await readUser(req);
  if (id) req.userId = id;
  next();
};

/* Signed in. */
export const requireAuth = (req, res, next) => {
  if (!req.userId) return res.status(401).json({ message: "Sign in again" });
  next();
};

/* Signed in, and the :user_id in the URL is that same person. */
export const requireSelf = (req, res, next) => {
  if (!req.userId) return res.status(401).json({ message: "Sign in again" });
  if (String(req.userId) !== String(req.params.user_id)) {
    return res.status(403).json({ message: "Not your account" });
  }
  next();
};
