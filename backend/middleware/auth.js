import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config.js";

/* Every private route goes through one of these. The user always comes from the
   signed token, never from the URL or the request body. */

const readUser = (req) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    const id = Number(decoded.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
};

/* Notes who is calling if the token is valid, and lets everyone through either way. It exists only so
   per-user rate limits can run before the route's own checks. It grants nothing. */
export const identify = (req, res, next) => {
  const id = readUser(req);
  if (id) req.userId = id;
  next();
};

/* Signed in. Sets req.userId. */
export const requireAuth = (req, res, next) => {
  const id = readUser(req);
  if (!id) return res.status(401).json({ message: "Sign in again" });
  req.userId = id;
  next();
};

/* Signed in, and the :user_id in the URL is that same person. */
export const requireSelf = (req, res, next) => {
  const id = readUser(req);
  if (!id) return res.status(401).json({ message: "Sign in again" });
  if (String(id) !== String(req.params.user_id)) {
    return res.status(403).json({ message: "Not your account" });
  }
  req.userId = id;
  next();
};
