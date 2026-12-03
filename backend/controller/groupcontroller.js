import crypto from "crypto";
import { db } from "../database/database.js";
import { computeStats } from "./habitscontroller.js";
import { settleChallenges } from "./groupextras.js";
import { buildFeed } from "../utils/grouplogic.js";

const MAX_MEMBERS = 20;
const MAX_OWNED = 10;
const TZ = "Asia/Kolkata";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I

const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const dayNum = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / 86400000);
const weekStartNum = (s) => {
  const n = dayNum(s);
  return n - ((new Date(n * 86400000).getUTCDay() + 6) % 7); // Monday
};

const makeCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");

const fail = (res, err, msg = "Something went wrong") => {
  console.error(msg, err);
  res.status(500).json({ message: msg });
};

const membership = async (groupId, userId) => {
  const r = await db.query(
    "SELECT role, share_progress, muted FROM group_members WHERE group_id=$1 AND user_id=$2",
    [groupId, userId]
  );
  return r.rows[0] || null;
};

/* Insert a group with a fresh code, retrying on the rare code clash. */
const insertGroup = async (name, ownerId) => {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await db.query(
        `WITH g AS (
           INSERT INTO groups (name, owner_id, invite_code) VALUES ($1,$2,$3) RETURNING id
         )
         INSERT INTO group_members (group_id, user_id, role)
         SELECT id, $2, 'owner' FROM g RETURNING group_id`,
        [name, ownerId, makeCode()]
      );
      return r.rows[0].group_id;
    } catch (e) {
      if (e.code !== "23505") throw e;
    }
  }
  throw new Error("Could not make a unique code");
};

export const createGroup = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 40) {
      return res.status(400).json({ message: "Give the group a name of 2 to 40 characters" });
    }
    const owned = await db.query("SELECT COUNT(*)::int AS n FROM groups WHERE owner_id=$1", [req.userId]);
    if (owned.rows[0].n >= MAX_OWNED) {
      return res.status(400).json({ message: `You can own up to ${MAX_OWNED} groups` });
    }
    const id = await insertGroup(name, req.userId);
    res.status(201).json({ id });
  } catch (err) {
    fail(res, err, "Could not create the group");
  }
};

export const joinGroup = async (req, res) => {
  try {
    const code = String(req.body.code || "").trim().toUpperCase();
    const g = await db.query("SELECT id FROM groups WHERE invite_code=$1", [code]);
    if (g.rows.length === 0) return res.status(404).json({ message: "No group has that code" });
    const id = g.rows[0].id;
    if (await membership(id, req.userId)) return res.json({ id, already: true });
    const count = await db.query("SELECT COUNT(*)::int AS n FROM group_members WHERE group_id=$1", [id]);
    if (count.rows[0].n >= MAX_MEMBERS) return res.status(400).json({ message: "This group is full" });
    await db.query(
      "INSERT INTO group_members (group_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
      [id, req.userId]
    );
    res.json({ id });
  } catch (err) {
    fail(res, err, "Could not join the group");
  }
};

export const listGroups = async (req, res) => {
  try {
    const r = await db.query(
      `SELECT g.id, g.name, gm.role, gm.muted,
              (SELECT COUNT(*)::int FROM group_members m WHERE m.group_id = g.id) AS members,
              (SELECT COUNT(DISTINCT (w.user_id, w.done_on))::int
                 FROM group_members o JOIN workoutdone w ON w.user_id = o.user_id
                WHERE o.group_id = g.id AND o.share_progress AND o.user_id <> $1
                  AND w.isdone AND w.updatedat > gm.last_seen_at) AS fresh
         FROM group_members gm JOIN groups g ON g.id = gm.group_id
        WHERE gm.user_id = $1 ORDER BY gm.muted, g.created_at DESC`,
      [req.userId]
    );
    // A muted group never shows a new-activity count
    res.json(r.rows.map((x) => ({ ...x, fresh: x.muted ? 0 : x.fresh })));
  } catch (err) {
    fail(res, err);
  }
};

export const getGroup = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    const me = await membership(groupId, req.userId);
    if (!me) return res.status(404).json({ message: "Group not found" });

    await settleChallenges(groupId); // a challenge reached since the last visit is won here, so it shows in the feed
    const g = await db.query("SELECT id, name, owner_id, invite_code FROM groups WHERE id=$1", [groupId]);
    const mem = await db.query(
      `SELECT gm.user_id, gm.role, gm.share_progress, gm.joined_at, p.firstname
         FROM group_members gm LEFT JOIN personalinfo p ON p.user_id = gm.user_id
        WHERE gm.group_id=$1 ORDER BY gm.joined_at`,
      [groupId]
    );

    const sharing = mem.rows.filter((m) => m.share_progress).map((m) => m.user_id);
    const daily = sharing.length
      ? await db.query(
          `SELECT user_id, to_char(done_on, 'YYYY-MM-DD') AS d, COUNT(*)::int AS n
             FROM workoutdone WHERE user_id = ANY($1) AND isdone GROUP BY user_id, done_on`,
          [sharing]
        )
      : { rows: [] };

    const today = todayIST();
    const wk = weekStartNum(today);
    const byUser = {};
    for (const row of daily.rows) (byUser[row.user_id] ||= []).push(row);

    /* Only first name and workout counts leave this function. Never profile or health fields. */
    const members = mem.rows.map((m) => {
      const base = {
        user_id: m.user_id,
        name: m.firstname || "Member",
        role: m.role,
        isMe: m.user_id === req.userId,
        sharing: m.share_progress,
      };
      if (!m.share_progress) return base;
      const rows = byUser[m.user_id] || [];
      const stats = computeStats(rows.map((r) => r.d), today);
      return {
        ...base,
        weekDone: rows.filter((r) => dayNum(r.d) >= wk).reduce((s, r) => s + r.n, 0),
        weekDays: rows.filter((r) => dayNum(r.d) >= wk).length,
        prevWeekDays: rows.filter((r) => dayNum(r.d) >= wk - 7 && dayNum(r.d) < wk).length,
        total: rows.reduce((s, r) => s + r.n, 0),
        streak: stats.current,
        doneToday: stats.doneToday,
        lastActive: stats.lastActive,
      };
    });

    const names = Object.fromEntries(members.map((m) => [m.user_id, m.name]));
    /* One line per person per day, newest first, with the cheers each one got. */
    const feedRows = sharing.length
      ? await db.query(
          `SELECT user_id, to_char(done_on,'YYYY-MM-DD') AS d, COUNT(*)::int AS n,
                  array_agg(exercisename ORDER BY updatedat) AS names, MAX(updatedat) AS at
             FROM workoutdone
            WHERE user_id = ANY($1) AND isdone AND done_on >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date - 13
            GROUP BY user_id, done_on ORDER BY MAX(updatedat) DESC LIMIT 20`,
          [sharing]
        )
      : { rows: [] };
    const cheers = await db.query(
      "SELECT target_user, to_char(on_date,'YYYY-MM-DD') AS d, user_id, emoji FROM group_reactions WHERE group_id=$1 AND on_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date - 13",
      [groupId]
    );
    const won = await db.query(
      `SELECT c.title, c.finished_at AS at, (SELECT COUNT(*)::int FROM challenge_awards a WHERE a.challenge_id = c.id) AS winners
         FROM group_challenges c WHERE c.group_id=$1 AND c.status='won' AND c.finished_at > NOW() - INTERVAL '14 days'`,
      [groupId]
    );
    const feed = [
      ...buildFeed(feedRows.rows, cheers.rows, names, req.userId),
      ...won.rows.map((c) => ({ type: "challenge", title: c.title, winners: c.winners, at: c.at })),
    ]
      .sort((x, y) => new Date(y.at) - new Date(x.at))
      .slice(0, 20);

    res.json({
      id: g.rows[0].id,
      name: g.rows[0].name,
      inviteCode: g.rows[0].invite_code,
      isOwner: g.rows[0].owner_id === req.userId,
      sharing: me.share_progress,
      members,
      muted: me.muted,
      feed,
    });
  } catch (err) {
    fail(res, err, "Could not load the group");
  }
};

export const regenerateCode = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    const me = await membership(groupId, req.userId);
    if (!me || me.role !== "owner") {
      return res.status(403).json({ message: "Only the owner can change the code" });
    }
    for (let i = 0; i < 5; i++) {
      try {
        const r = await db.query("UPDATE groups SET invite_code=$1 WHERE id=$2 RETURNING invite_code", [
          makeCode(),
          groupId,
        ]);
        return res.json({ inviteCode: r.rows[0].invite_code });
      } catch (e) {
        if (e.code !== "23505") throw e;
      }
    }
    res.status(500).json({ message: "Try again" });
  } catch (err) {
    fail(res, err);
  }
};

export const setSharing = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    if (!(await membership(groupId, req.userId))) return res.status(404).json({ message: "Group not found" });
    // Either setting can be sent alone; the other keeps its value.
    await db.query(
      `UPDATE group_members SET share_progress = COALESCE($1, share_progress), muted = COALESCE($2, muted)
        WHERE group_id=$3 AND user_id=$4`,
      [
        typeof req.body.share_progress === "boolean" ? req.body.share_progress : null,
        typeof req.body.muted === "boolean" ? req.body.muted : null,
        groupId,
        req.userId,
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};

/* Leave the group, or (owner only) remove someone else. */
export const removeMember = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    const target = Number(req.params.userId);
    const me = await membership(groupId, req.userId);
    if (!me) return res.status(404).json({ message: "Group not found" });

    if (target !== req.userId) {
      if (me.role !== "owner") return res.status(403).json({ message: "Only the owner can remove members" });
      await db.query("DELETE FROM group_members WHERE group_id=$1 AND user_id=$2", [groupId, target]);
      await db.query("DELETE FROM group_plan_follows WHERE group_id=$1 AND user_id=$2", [groupId, target]);
      return res.json({ ok: true });
    }

    await db.query("DELETE FROM group_members WHERE group_id=$1 AND user_id=$2", [groupId, req.userId]);
    await db.query("DELETE FROM group_plan_follows WHERE group_id=$1 AND user_id=$2", [groupId, req.userId]); // the plan stays as it is
    if (me.role === "owner") {
      const next = await db.query(
        "SELECT user_id FROM group_members WHERE group_id=$1 ORDER BY joined_at LIMIT 1",
        [groupId]
      );
      if (next.rows.length === 0) {
        await db.query("DELETE FROM groups WHERE id=$1", [groupId]);
      } else {
        await db.query("UPDATE group_members SET role='owner' WHERE group_id=$1 AND user_id=$2", [
          groupId,
          next.rows[0].user_id,
        ]);
        await db.query("UPDATE groups SET owner_id=$1 WHERE id=$2", [next.rows[0].user_id, groupId]);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};

/* Owner only: change the group's name. */
export const renameGroup = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    const me = await membership(groupId, req.userId);
    if (!me) return res.status(404).json({ message: "Group not found" });
    if (me.role !== "owner") return res.status(403).json({ message: "Only the owner can rename the group" });
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 40) {
      return res.status(400).json({ message: "Give the group a name of 2 to 40 characters" });
    }
    await db.query("UPDATE groups SET name=$1 WHERE id=$2", [name, groupId]);
    res.json({ ok: true, name });
  } catch (err) {
    fail(res, err, "Could not rename the group");
  }
};

export const deleteGroup = async (req, res) => {
  try {
    const groupId = Number(req.params.id);
    const me = await membership(groupId, req.userId);
    if (!me || me.role !== "owner") {
      return res.status(403).json({ message: "Only the owner can delete the group" });
    }
    await db.query("DELETE FROM groups WHERE id=$1", [groupId]);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
};
