import { db } from "../database/database.js";
import bcrypt from "bcrypt";
import axios from "axios";
import { oauth2client } from "../utils/googleconfig.js";

import { ALLOWED_ORIGINS } from "../config.js";
import { makeToken, endOldSessions } from "../middleware/auth.js";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Emails are compared case-insensitively, so "A@x.com" and "a@x.com" are one account. */
const normEmail = (e) => String(e || "").trim().toLowerCase();
const hasProfile = async (userId) =>
  (await db.query("SELECT 1 FROM personalinfo WHERE user_id=$1", [userId])).rows.length > 0;

export const signin = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim().slice(0, 80);
    const email = normEmail(req.body.email);
    const password = String(req.body.password || "");

    if (!EMAIL.test(email)) return res.status(400).json({ message: "Enter a valid email address" });
    if (password.length < 6) return res.status(400).json({ message: "Use a password of at least 6 characters" });

    const exists = await db.query("SELECT 1 FROM userdetails WHERE lower(email)=$1", [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: "An account with this email already exists. Log in instead." });
    }

    const hashed = await bcrypt.hash(password, 10);
    const result = await db.query(
      "INSERT INTO userdetails (name, email, password) VALUES ($1,$2,$3) RETURNING user_id",
      [name || null, email, hashed]
    );
    const userid = result.rows[0].user_id;

    return res.status(201).json({
      success: true,
      message: "Sign up successful",
      userid,
      hasProfile: false,
      token: makeToken(userid, hashed),
    });
  } catch (err) {
    console.error("signin failed:", err.message);
    return res.status(500).json({ message: "Could not create your account" });
  }
};

export const login = async (req, res) => {
  try {
    const email = normEmail(req.body.email);
    const password = String(req.body.password || "");
    if (!email || !password) return res.status(400).json({ message: "Enter your email and password" });

    const result = await db.query("SELECT user_id, password FROM userdetails WHERE lower(email)=$1", [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: "Email or password is wrong" });
    if (!user.password) return res.status(401).json({ message: "This account uses Google sign-in" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Email or password is wrong" });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      userid: user.user_id,
      hasProfile: await hasProfile(user.user_id),
      token: makeToken(user.user_id, user.password),
    });
  } catch (err) {
    console.error("login failed:", err.message);
    return res.status(500).json({ message: "Could not log you in" });
  }
};

export const googlelogin = async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) return res.status(400).json({ message: "Google sign-in was cancelled" });

    /* The redirect flow sends the callback URL it used; Google needs the same one back.
       Only our own frontend origins are accepted. Without it, the popup flow ("postmessage") is used. */
    const redirect = req.query.redirect_uri ? String(req.query.redirect_uri) : null;
    if (redirect) {
      let ok = false;
      try {
        const u = new URL(redirect);
        ok = ALLOWED_ORIGINS.includes(u.origin) && u.pathname === "/auth/callback/google";
      } catch {}
      if (!ok) return res.status(400).json({ message: "Google sign-in was started from an unknown address" });
    }
    const { tokens } = await oauth2client.getToken(redirect ? { code, redirect_uri: redirect } : code);
    const userRes = await axios.get("https://www.googleapis.com/oauth2/v1/userinfo?alt=json", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const email = normEmail(userRes.data.email);
    const name = userRes.data.name || null;
    if (!email || userRes.data.verified_email === false) {
      return res.status(400).json({ message: "Google did not share a verified email address" });
    }

    let user = (await db.query("SELECT user_id, password FROM userdetails WHERE lower(email)=$1", [email])).rows[0];
    if (!user) {
      user = (
        await db.query("INSERT INTO userdetails (name, email, password) VALUES ($1,$2,NULL) RETURNING user_id", [name, email])
      ).rows[0];
    } else if (user.password) {
      /* Sign-up never checks that the email is yours, so this password may be a stranger's. Google has
         now shown who owns the email: remove the password and end every session made with it. */
      await db.query("UPDATE userdetails SET password=NULL WHERE user_id=$1", [user.user_id]);
      endOldSessions(user.user_id, null);
    }

    return res.json({
      success: true,
      logged: true,
      message: "Google sign-in successful",
      userid: user.user_id,
      hasProfile: await hasProfile(user.user_id),
      token: makeToken(user.user_id, null),
    });
  } catch (err) {
    console.error("Google login failed:", err.message);
    return res.status(500).json({ message: "Google sign-in failed" });
  }
};

/* Never sends the password hash to the browser. */
export const getid = async (req, res) => {
  try {
    const result = await db.query("SELECT user_id, name, email FROM userdetails WHERE user_id=$1", [req.userId]);
    if (result.rows.length === 0) return res.status(401).json({ message: "Account not found. Sign in again." });
    return res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("getid failed:", err.message);
    return res.status(500).json({ message: "Could not load your account" });
  }
};

/* ── Profile ─────────────────────────────────────────────────────────────────── */

const COLS = [
  "firstname", "secondname", "age", "gender", "height", "weight", "bmi", "condition",
  "location", "frequency", "duration", "goal", "diet", "meal", "allergy",
  "experience", "equipment", "injury", "activity", "targetweight",
];
const NUMERIC = new Set(["age", "height", "weight", "bmi", "targetweight"]);
/* Pick-several answers, stored as "Knee, Lower back". */
const MULTI = new Set(["equipment", "injury", "condition", "allergy"]);

/* Trims, removes repeats, caps the count, and keeps "None" only when it is the sole answer. */
const cleanMulti = (raw) => {
  const list = [...new Set(String(raw).split(",").map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);
  const real = list.filter((x) => x.toLowerCase() !== "none");
  return (real.length ? real : list.slice(0, 1)).join(", ").slice(0, 300) || null;
};

/* Cleans the form and works BMI out on the server, so it always matches height and weight. */
const profileValues = (body) => {
  const v = {};
  for (const c of COLS) {
    const raw = body[c];
    if (NUMERIC.has(c)) {
      const n = Number(raw);
      v[c] = raw === "" || raw == null || !Number.isFinite(n) ? null : n;
    } else if (MULTI.has(c)) {
      v[c] = raw === "" || raw == null ? null : cleanMulti(raw);
    } else {
      v[c] = raw === "" || raw == null ? null : String(raw).trim().slice(0, 80);
    }
  }
  if (v.height > 0 && v.weight > 0) v.bmi = Number((v.weight / (v.height / 100) ** 2).toFixed(2));
  const errors = [];
  if (!v.firstname) errors.push("first name");
  if (!(v.age >= 10 && v.age <= 100)) errors.push("an age from 10 to 100");
  if (!(v.height >= 100 && v.height <= 250)) errors.push("a height from 100 to 250 cm");
  if (!(v.weight >= 25 && v.weight <= 300)) errors.push("a weight from 25 to 300 kg");
  if (v.targetweight != null && !(v.targetweight >= 25 && v.targetweight <= 300)) errors.push("a goal weight from 25 to 300 kg");
  return { v, errors };
};

const adddetails = async (req, res) => {
  const { v, errors } = profileValues(req.body);
  if (errors.length) return res.status(400).json({ message: `Check your answers: ${errors.join(", ")}` });
  try {
    // Saving twice (double click, back button, retry) updates the row instead of failing
    await db.query(
      `INSERT INTO personalinfo (user_id, ${COLS.join(", ")})
       VALUES ($1, ${COLS.map((_, i) => "$" + (i + 2)).join(", ")})
       ON CONFLICT (user_id) DO UPDATE SET ${COLS.map((c) => `${c}=EXCLUDED.${c}`).join(", ")}`,
      [req.userId, ...COLS.map((c) => v[c])]
    );
    res.status(200).json({ message: "details saved", detailsfilled: true });
  } catch (err) {
    console.error("adddetails failed:", err.message);
    res.status(500).json({ message: "Could not save your details" });
  }
};

export const updateuser = async (req, res) => {
  const { v, errors } = profileValues(req.body);
  if (errors.length) return res.status(400).json({ message: `Check your answers: ${errors.join(", ")}` });
  try {
    const r = await db.query(
      `UPDATE personalinfo SET ${COLS.map((c, i) => `${c}=$${i + 1}`).join(", ")}
       WHERE user_id=$${COLS.length + 1} RETURNING *`,
      [...COLS.map((c) => v[c]), req.userId]
    );
    if (r.rows.length === 0) return res.status(404).json({ message: "Fill in your profile first" });
    return res.status(200).json({ success: true, message: "Profile updated", user: r.rows[0] });
  } catch (err) {
    console.error("updateuser failed:", err.message);
    return res.status(500).json({ message: "Could not update your profile" });
  }
};

export default {
  signin,
  login,
  adddetails,
  googlelogin,
  getid,
  updateuser,
};
