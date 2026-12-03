import { db } from "../database/database.js";
import { askAI } from "../utils/ai/client.js";
import { todayIST } from "../utils/time.js";
import { parseExercises, isRest } from "../utils/workout/review.js";
import { computeStats } from "./habitscontroller.js";
import {
  EMOJI, CHALLENGE_XP, addDays, dayNum, mondayOf, evaluateChallenge, challengeTitle, checkChallengeInput,
  fallbackRecap, fallbackSuggestion, templateRows, templateList, TEMPLATES,
} from "../utils/grouplogic.js";

/* Everything a group can do beyond the basics: challenges, reactions, shared workouts, a group plan
   and the weekly recap. The first-name-only rule of the basic group page applies here too: nothing from the
   profile or health fields is ever returned, and people who do not share progress are never counted. */

const fail = (res, err, msg = "Something went wrong") => {
  console.error(msg, err);
  res.status(500).json({ message: msg });
};

const membership = async (groupId, userId) =>
  (await db.query("SELECT role, share_progress, muted FROM group_members WHERE group_id=$1 AND user_id=$2", [groupId, userId])).rows[0] || null;

/* Resolves the group and the caller's membership, or answers 404 itself. */
const gate = async (req, res, ownerOnly = false) => {
  const gid = Number(req.params.id);
  const me = Number.isInteger(gid) ? await membership(gid, req.userId) : null;
  if (!me) {
    res.status(404).json({ message: "Group not found" });
    return null;
  }
  if (ownerOnly && me.role !== "owner") {
    res.status(403).json({ message: "Only the owner can do that" });
    return null;
  }
  return { gid, me };
};

const firstNames = async (ids) => {
  if (!ids.length) return {};
  const r = await db.query("SELECT user_id, firstname FROM personalinfo WHERE user_id = ANY($1)", [ids]);
  const out = {};
  for (const row of r.rows) out[row.user_id] = row.firstname || "Member";
  for (const id of ids) out[id] ||= "Member";
  return out;
};

const sharingIds = async (gid) =>
  (await db.query("SELECT user_id FROM group_members WHERE group_id=$1 AND share_progress", [gid])).rows.map((r) => r.user_id);

/* Today's ticks guard: copying a plan changes the exercise list, and ticks are saved by position. */
const startedToday = async (userId, day) => {
  const r = await db.query(
    `SELECT 1 FROM workoutdone WHERE user_id=$1 AND done_on=$2::date AND isdone ${day ? "AND day=$3" : ""} LIMIT 1`,
    day ? [userId, todayIST(), day] : [userId, todayIST()]
  );
  return r.rowCount > 0;
};
const STARTED = "You already trained today, so your plan cannot be swapped now. Try again tomorrow.";

/* ── Challenges ──────────────────────────────────────────────────────────────── */

/* Dates come back as text (s = start, e = end). The driver would turn a DATE into a local-time JS Date and can move it a day. */
const OPEN_SQL = "SELECT *, to_char(starts_on,'YYYY-MM-DD') AS s, to_char(ends_on,'YYYY-MM-DD') AS e FROM group_challenges";

const daysIn = async (gid, from, to) => {
  const r = await db.query(
    `SELECT w.user_id, COUNT(DISTINCT w.done_on)::int AS days
       FROM workoutdone w
       JOIN group_members gm ON gm.group_id=$1 AND gm.user_id=w.user_id AND gm.share_progress
      WHERE w.isdone AND w.done_on BETWEEN $2::date AND $3::date
      GROUP BY w.user_id`,
    [gid, from, to]
  );
  return r.rows;
};

/* Decides every open challenge of the group: won (with bonus XP written once) or ended. Safe to call often. */
export async function settleChallenges(gid) {
  const today = todayIST();
  const open = await db.query(`${OPEN_SQL} WHERE group_id=$1 AND status='active'`, [gid]);
  const live = [];
  for (const ch of open.rows) {
    const rows = await daysIn(gid, ch.s, ch.e);
    const ev = evaluateChallenge({ ...ch, ends_on: ch.e }, rows, today);
    if (ev.reached) {
      await db.query("UPDATE group_challenges SET status='won', finished_at=NOW() WHERE id=$1 AND status='active'", [ch.id]);
      for (const uid of ev.winners) {
        await db.query("INSERT INTO challenge_awards (challenge_id, user_id, xp) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [ch.id, uid, CHALLENGE_XP]);
      }
    } else if (ev.over) {
      await db.query("UPDATE group_challenges SET status='ended', finished_at=NOW() WHERE id=$1 AND status='active'", [ch.id]);
    } else {
      live.push({ ch, ev });
    }
  }
  return live;
}

export const getChallenges = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const live = await settleChallenges(g.gid);
    const ids = [...new Set(live.flatMap((l) => l.ev.people.map((p) => p.user_id)))];
    const nameOf = await firstNames(ids);
    const sharing = (await sharingIds(g.gid)).length;
    const members = (await db.query("SELECT COUNT(*)::int AS n FROM group_members WHERE group_id=$1", [g.gid])).rows[0].n;

    const active = live.map(({ ch, ev }) => ({
      id: ch.id,
      title: ch.title,
      mode: ch.mode,
      target: ch.target,
      endsOn: ch.e,
      left: ev.left,
      progress: ev.progress,
      outOf: ev.outOf,
      people: ev.people.map((p) => ({ name: nameOf[p.user_id] || "Member", days: p.days, isMe: p.user_id === req.userId })),
    }));

    const past = await db.query(
      `SELECT c.id, c.title, c.status, c.finished_at,
              (SELECT COUNT(*)::int FROM challenge_awards a WHERE a.challenge_id = c.id) AS winners,
              (SELECT xp FROM challenge_awards a WHERE a.challenge_id = c.id AND a.user_id = $2) AS my_xp
         FROM group_challenges c
        WHERE c.group_id=$1 AND c.status <> 'active' ORDER BY c.finished_at DESC NULLS LAST LIMIT 6`,
      [g.gid, req.userId]
    );

    res.json({
      active,
      past: past.rows.map((p) => ({ id: p.id, title: p.title, status: p.status, winners: p.winners, myXp: p.my_xp, at: p.finished_at })),
      xp: CHALLENGE_XP,
      privateCount: Math.max(0, members - sharing),
      sharing: Math.max(1, sharing),
      canCreate: g.me.role === "owner",
    });
  } catch (err) {
    fail(res, err, "Could not load challenges");
  }
};

export const createChallenge = async (req, res) => {
  try {
    const g = await gate(req, res, true);
    if (!g) return;
    const sharing = Math.max(1, (await sharingIds(g.gid)).length);
    const input = checkChallengeInput(req.body, sharing);
    if (input.error) return res.status(400).json({ message: input.error });
    const open = await db.query("SELECT COUNT(*)::int AS n FROM group_challenges WHERE group_id=$1 AND status='active'", [g.gid]);
    if (open.rows[0].n >= 1) return res.status(409).json({ message: "A challenge is already running. Let it finish, or remove it, before starting another." });

    const today = todayIST();
    const ends = addDays(today, input.days - 1);
    const r = await db.query(
      `INSERT INTO group_challenges (group_id, created_by, title, mode, target, starts_on, ends_on)
       VALUES ($1,$2,$3,$4,$5,$6::date,$7::date) RETURNING id`,
      [g.gid, req.userId, challengeTitle(input.mode, input.target, input.days), input.mode, input.target, today, ends]
    );
    res.status(201).json({ id: r.rows[0].id });
  } catch (err) {
    fail(res, err, "Could not start the challenge");
  }
};

export const deleteChallenge = async (req, res) => {
  try {
    const g = await gate(req, res, true);
    if (!g) return;
    const r = await db.query("DELETE FROM group_challenges WHERE id=$1 AND group_id=$2 AND status <> 'won' RETURNING id", [Number(req.params.cid), g.gid]);
    if (!r.rowCount) return res.status(409).json({ message: "Only an open or ended challenge can be removed. A won one keeps its XP." });
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};

/* ── Reactions ───────────────────────────────────────────────────────────────── */

export const react = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const target = Number(req.body.user_id);
    const date = String(req.body.date || "");
    const emoji = String(req.body.emoji || "");
    if (!EMOJI.includes(emoji) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(target)) return res.status(400).json({ message: "Unknown reaction" });
    if (target === req.userId) return res.status(400).json({ message: "Cheer someone else on" });

    // The day must exist and the person must share progress with this group
    const ok = await db.query(
      `SELECT 1 FROM group_members gm JOIN workoutdone w ON w.user_id = gm.user_id
        WHERE gm.group_id=$1 AND gm.user_id=$2 AND gm.share_progress AND w.isdone AND w.done_on=$3::date LIMIT 1`,
      [g.gid, target, date]
    );
    if (!ok.rowCount) return res.status(404).json({ message: "Nothing to react to" });

    const del = await db.query(
      "DELETE FROM group_reactions WHERE group_id=$1 AND target_user=$2 AND on_date=$3::date AND user_id=$4 AND emoji=$5",
      [g.gid, target, date, req.userId, emoji]
    );
    if (!del.rowCount) {
      await db.query(
        "INSERT INTO group_reactions (group_id, target_user, on_date, user_id, emoji) VALUES ($1,$2,$3::date,$4,$5) ON CONFLICT DO NOTHING",
        [g.gid, target, date, req.userId, emoji]
      );
    }
    res.json({ on: !del.rowCount });
  } catch (err) {
    fail(res, err);
  }
};

/* ── Shared workouts ─────────────────────────────────────────────────────────── */

const MAX_SHARED = 30;

export const listShared = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const r = await db.query("SELECT id, user_id, focus, exercises, created_at FROM group_shared WHERE group_id=$1 ORDER BY created_at DESC LIMIT 20", [g.gid]);
    const nameOf = await firstNames([...new Set(r.rows.map((x) => x.user_id))]);
    res.json(
      r.rows.map((x) => ({
        id: x.id,
        by: nameOf[x.user_id] || "Member",
        mine: x.user_id === req.userId,
        focus: x.focus,
        exercises: x.exercises,
        at: x.created_at,
      }))
    );
  } catch (err) {
    fail(res, err, "Could not load shared workouts");
  }
};

export const shareWorkout = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const day = Number(req.body.day);
    if (!Number.isInteger(day) || day < 1 || day > 7) return res.status(400).json({ message: "Pick one of your 7 plan days" });
    const row = (await db.query("SELECT focus, exercises FROM workouts WHERE user_id=$1 AND day=$2", [req.userId, day])).rows[0];
    if (!row || isRest(row.focus || "", parseExercises(row.exercises))) return res.status(400).json({ message: "That is a rest day, so there is no workout to share." });

    const count = await db.query("SELECT COUNT(*)::int AS n FROM group_shared WHERE group_id=$1", [g.gid]);
    if (count.rows[0].n >= MAX_SHARED) return res.status(400).json({ message: "This group has a lot of shared workouts already. Ask someone to remove an old one." });
    const same = await db.query("SELECT 1 FROM group_shared WHERE group_id=$1 AND user_id=$2 AND exercises=$3", [g.gid, req.userId, row.exercises]);
    if (same.rowCount) return res.status(409).json({ message: "You already shared that workout." });

    const r = await db.query("INSERT INTO group_shared (group_id, user_id, focus, exercises) VALUES ($1,$2,$3,$4) RETURNING id", [g.gid, req.userId, row.focus, row.exercises]);
    res.status(201).json({ id: r.rows[0].id });
  } catch (err) {
    fail(res, err, "Could not share the workout");
  }
};

export const deleteShared = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const r = await db.query(
      "DELETE FROM group_shared WHERE id=$1 AND group_id=$2 AND (user_id=$3 OR $4) RETURNING id",
      [Number(req.params.sid), g.gid, req.userId, g.me.role === "owner"]
    );
    if (!r.rowCount) return res.status(404).json({ message: "That workout is gone, or it is not yours to remove." });
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};

/* Puts a shared workout on one of the caller's own plan days. */
export const copyShared = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const day = Number(req.body.day);
    if (!Number.isInteger(day) || day < 1 || day > 7) return res.status(400).json({ message: "Pick one of your 7 plan days" });
    const src = (await db.query("SELECT focus, exercises FROM group_shared WHERE id=$1 AND group_id=$2", [Number(req.params.sid), g.gid])).rows[0];
    if (!src) return res.status(404).json({ message: "That workout is gone" });
    if (await startedToday(req.userId, day)) return res.status(409).json({ message: STARTED });

    await db.query(
      `INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id, day) DO UPDATE SET focus=EXCLUDED.focus, exercises=EXCLUDED.exercises`,
      [req.userId, day, src.focus, src.exercises]
    );
    await afterPlanChange(req.userId);
    res.json({ ok: true, day });
  } catch (err) {
    fail(res, err, "Could not add it to your plan");
  }
};

/* The plan changed under any review or Today adjustment, so those no longer match. */
const afterPlanChange = async (userId) => {
  await db.query("DELETE FROM plan_reviews WHERE user_id=$1", [userId]);
  await db.query("DELETE FROM today_adjust WHERE user_id=$1 AND on_date=$2::date", [userId, todayIST()]);
};

/* ── Group plan ──────────────────────────────────────────────────────────────── */

const myDays = async (userId) =>
  (await db.query("SELECT day, focus, exercises FROM workouts WHERE user_id=$1 AND day <= 7 ORDER BY day", [userId])).rows.map((r) => ({
    day: Number(r.day),
    focus: r.focus || "",
    exercises: r.exercises || "",
  }));

export const getPlan = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const p = (await db.query("SELECT title, days, set_by, set_at FROM group_plans WHERE group_id=$1", [g.gid])).rows[0];
    const follow = (await db.query("SELECT followed_at FROM group_plan_follows WHERE group_id=$1 AND user_id=$2", [g.gid, req.userId])).rows[0];
    const followers = (await db.query("SELECT COUNT(*)::int AS n FROM group_plan_follows WHERE group_id=$1", [g.gid])).rows[0].n;
    const by = p?.set_by ? (await firstNames([p.set_by]))[p.set_by] : null;
    res.json({
      plan: p
        ? {
            title: p.title,
            by,
            at: p.set_at,
            days: p.days.map((d) => ({ day: d.day, focus: d.focus, exercises: d.exercises, rest: isRest(d.focus || "", parseExercises(d.exercises)) })),
          }
        : null,
      following: !!follow,
      followers,
      templates: g.me.role === "owner" ? templateList() : [],
      canSet: g.me.role === "owner",
    });
  } catch (err) {
    fail(res, err, "Could not load the group plan");
  }
};

export const setPlan = async (req, res) => {
  try {
    const g = await gate(req, res, true);
    if (!g) return;
    let title;
    let days;
    if (req.body.template) {
      days = templateRows(String(req.body.template));
      if (!days) return res.status(400).json({ message: "Unknown template" });
      title = TEMPLATES[req.body.template].title;
    } else if (req.body.fromMine) {
      const mine = await myDays(req.userId);
      if (!mine.some((d) => !isRest(d.focus, parseExercises(d.exercises)))) return res.status(400).json({ message: "Your own plan has no training days to share." });
      const byDay = Object.fromEntries(mine.map((d) => [d.day, d]));
      days = Array.from({ length: 7 }, (_, i) => byDay[i + 1] || { day: i + 1, focus: "Rest", exercises: "" });
      title = String(req.body.title || "").replace(/[\n\r]/g, " ").trim().slice(0, 50) || "Owner's plan";
    } else {
      return res.status(400).json({ message: "Pick a template or use your own plan." });
    }
    await db.query(
      `INSERT INTO group_plans (group_id, title, days, set_by) VALUES ($1,$2,$3,$4)
       ON CONFLICT (group_id) DO UPDATE SET title=EXCLUDED.title, days=EXCLUDED.days, set_by=EXCLUDED.set_by, set_at=NOW()`,
      [g.gid, title, JSON.stringify(days), req.userId]
    );
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, "Could not set the group plan");
  }
};

export const clearPlan = async (req, res) => {
  try {
    const g = await gate(req, res, true);
    if (!g) return;
    await db.query("DELETE FROM group_plans WHERE group_id=$1", [g.gid]);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};

/* Copies the group plan into the caller's own plan. What was there is kept, once, so unfollow can bring it back. */
export const followPlan = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const p = (await db.query("SELECT days FROM group_plans WHERE group_id=$1", [g.gid])).rows[0];
    if (!p) return res.status(404).json({ message: "This group has no plan yet" });
    if (await startedToday(req.userId)) return res.status(409).json({ message: STARTED });

    const before = await myDays(req.userId);
    await db.query(
      "INSERT INTO group_plan_follows (group_id, user_id, previous) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      [g.gid, req.userId, JSON.stringify(before)]
    );
    for (const d of p.days) {
      await db.query(
        `INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1,$2,$3,$4)
         ON CONFLICT (user_id, day) DO UPDATE SET focus=EXCLUDED.focus, exercises=EXCLUDED.exercises`,
        [req.userId, d.day, d.focus, d.exercises]
      );
    }
    await afterPlanChange(req.userId);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, "Could not follow the plan");
  }
};

export const unfollowPlan = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const f = (await db.query("SELECT previous FROM group_plan_follows WHERE group_id=$1 AND user_id=$2", [g.gid, req.userId])).rows[0];
    if (!f) return res.status(404).json({ message: "You are not following this plan" });
    if (await startedToday(req.userId)) return res.status(409).json({ message: STARTED });

    await db.query("DELETE FROM workouts WHERE user_id=$1 AND day <= 7", [req.userId]);
    for (const d of f.previous) {
      await db.query("INSERT INTO workouts (user_id, day, focus, exercises) VALUES ($1,$2,$3,$4)", [req.userId, d.day, d.focus, d.exercises]);
    }
    await db.query("DELETE FROM group_plan_follows WHERE group_id=$1 AND user_id=$2", [g.gid, req.userId]);
    await afterPlanChange(req.userId);
    res.json({ ok: true, restored: f.previous.length });
  } catch (err) {
    fail(res, err, "Could not restore your plan");
  }
};

/* ── Weekly recap ────────────────────────────────────────────────────────────── */

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

async function groupFacts(gid) {
  const today = todayIST();
  const monday = mondayOf(today);
  const prev = addDays(monday, -7);
  const ids = await sharingIds(gid);
  const nameOf = await firstNames(ids);
  const facts = { sharing: ids.length, weekDays: 0, prevWeekDays: 0, leader: null, topStreak: null, quiet: [], challenge: null };
  if (!ids.length) return facts;

  const all = await db.query(
    `SELECT user_id, to_char(done_on,'YYYY-MM-DD') AS d FROM workoutdone WHERE user_id = ANY($1) AND isdone GROUP BY user_id, done_on`,
    [ids]
  );
  const byUser = {};
  for (const r of all.rows) (byUser[r.user_id] ||= []).push(r.d);

  const weekCount = {};
  const trainedOn = new Set();
  for (const r of all.rows) {
    if (r.d >= monday) {
      facts.weekDays++;
      weekCount[r.user_id] = (weekCount[r.user_id] || 0) + 1;
      trainedOn.add(r.d);
    } else if (r.d >= prev) facts.prevWeekDays++;
  }
  const lead = Object.entries(weekCount).sort((a, b) => b[1] - a[1])[0];
  if (lead) facts.leader = { name: nameOf[lead[0]], days: lead[1] };

  let best = null;
  for (const id of ids) {
    const s = computeStats(byUser[id] || [], today);
    if (!best || s.current > best.days) best = { name: nameOf[id], days: s.current };
  }
  facts.topStreak = best;

  // Days of this week that are already over and had no training from anyone
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    if (dayNum(d) < dayNum(today) && !trainedOn.has(d)) facts.quiet.push(WEEKDAYS[i]);
  }

  const open = (await db.query(`${OPEN_SQL} WHERE group_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 1`, [gid])).rows[0];
  if (open) {
    const ev = evaluateChallenge({ ...open, ends_on: open.e }, await daysIn(gid, open.s, open.e), today);
    facts.challenge = { title: open.title, progress: ev.progress, outOf: ev.outOf };
  }
  return facts;
}

const readJSON = (text) => {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  try {
    return JSON.parse(text.slice(a, b + 1));
  } catch {
    return null;
  }
};

const shapeSummary = (j, facts) => {
  if (!j || typeof j.recap !== "string") return null;
  const recap = j.recap.replace(/\s+/g, " ").trim().slice(0, 700);
  if (recap.length < 40) return null;
  let suggestion = fallbackSuggestion(facts);
  const s = j.suggestion && checkChallengeInput(j.suggestion, Math.max(1, facts.sharing));
  if (s && !s.error) suggestion = { ...s, why: String(j.suggestion.why || suggestion.why).replace(/\s+/g, " ").trim().slice(0, 180) };
  return { recap, suggestion };
};

async function buildSummary(gid) {
  const facts = await groupFacts(gid);
  let recap = fallbackRecap(facts);
  let suggestion = fallbackSuggestion(facts);
  let source = "facts";

  if (facts.sharing > 0) {
    const lines = [
      `Members sharing progress: ${facts.sharing}`,
      `Training days this week so far: ${facts.weekDays} (last week: ${facts.prevWeekDays})`,
      facts.leader ? `Most training days this week: ${facts.leader.name}, ${facts.leader.days}` : "Nobody has trained this week yet",
      facts.topStreak ? `Longest current streak: ${facts.topStreak.name}, ${facts.topStreak.days} days` : "",
      facts.quiet.length ? `Days this week nobody trained: ${facts.quiet.join(", ")}` : "",
      facts.challenge ? `Open challenge: "${facts.challenge.title}", ${facts.challenge.progress} of ${facts.challenge.outOf}` : "No open challenge",
    ].filter(Boolean);
    const prompt = `You write the weekly recap for a small fitness group. Use ONLY these facts. Never invent names, numbers or events.

FACTS
${lines.join("\n")}

Write 2 to 4 short sentences, warm and plain, no emojis, no hashtags, no exclamation marks. Praise something real, name one gap if there is one.
Then suggest ONE challenge for next week.

Reply with JSON only:
{"recap":"...","suggestion":{"mode":"total or each","target":number,"days":7,"why":"one short sentence"}}
mode total = all members' training days add up to the target. mode each = every member reaches the target. days is 7, 14 or 30.`;
    try {
      const { result } = await askAI({
        messages: [{ role: "user", content: prompt }],
        maxTokens: 600,
        timeoutMs: 45000,
        validate: (text) => shapeSummary(readJSON(text), facts),
      });
      recap = result.recap;
      suggestion = result.suggestion;
      source = "ai";
    } catch (err) {
      console.warn("group recap: AI unavailable, using the facts only:", err.message);
    }
  }
  return { recap, suggestion, source };
}

const summaryOut = (row) => (row ? { body: row.body, suggestion: row.suggestion, source: row.source, at: row.created_at } : null);

export const getSummary = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const r = await db.query("SELECT * FROM group_summaries WHERE group_id=$1 AND week_start=$2::date", [g.gid, mondayOf(todayIST())]);
    res.json({ summary: summaryOut(r.rows[0]), canStart: g.me.role === "owner" });
  } catch (err) {
    fail(res, err, "Could not load the recap");
  }
};

/* Writes this week's recap. Within the hour, the saved one is returned instead of calling the AI again. */
export const makeSummary = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    const week = mondayOf(todayIST());
    const have = (await db.query("SELECT * FROM group_summaries WHERE group_id=$1 AND week_start=$2::date", [g.gid, week])).rows[0];
    if (have && Date.now() - new Date(have.created_at).getTime() < 60 * 60 * 1000) return res.json({ summary: summaryOut(have), canStart: g.me.role === "owner", reused: true });

    const out = await buildSummary(g.gid);
    const row = (
      await db.query(
        `INSERT INTO group_summaries (group_id, week_start, body, suggestion, source) VALUES ($1,$2::date,$3,$4,$5)
         ON CONFLICT (group_id, week_start) DO UPDATE SET body=EXCLUDED.body, suggestion=EXCLUDED.suggestion, source=EXCLUDED.source, created_at=NOW()
         RETURNING *`,
        [g.gid, week, out.recap, JSON.stringify(out.suggestion), out.source]
      )
    ).rows[0];
    res.json({ summary: summaryOut(row), canStart: g.me.role === "owner" });
  } catch (err) {
    fail(res, err, "Could not write the recap");
  }
};

/* ── Mute, and "seen" for the new-activity badge ─────────────────────────────── */

export const markSeen = async (req, res) => {
  try {
    const g = await gate(req, res);
    if (!g) return;
    await db.query("UPDATE group_members SET last_seen_at=NOW() WHERE group_id=$1 AND user_id=$2", [g.gid, req.userId]);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};
