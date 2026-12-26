import { db } from "../database/database.js";
import { askAI } from "../utils/ai/client.js";
import { parseModelJSON, salvageReply, looksLikeJSON, replyText } from "../utils/ai/parse.js";
import { loadCoachData } from "../utils/coach/context.js";
import { getMemory } from "../utils/coach/memory.js";
import { detectIntents, slicesFor, retrieve } from "../utils/coach/retrieval.js";
import { createProposal, applyAction, undoAction, dismissAction } from "../utils/coach/actions.js";

const HISTORY = 6; // earlier messages sent with each question, so follow-ups make sense

/* Messages saved by older versions were stored as a Postgres array literal
   ({"line one","line two"}). Turn them back into plain text with line breaks. */
const normalise = (text) => {
  const t = String(text ?? "");
  // A message saved when the model's JSON could not be read: recover the words, never show the braces.
  if (looksLikeJSON(t)) {
    const reply = replyText(parseModelJSON(t)?.reply) || salvageReply(t);
    return reply ? tidy(reply) : t;
  }
  if (!(t.startsWith("{") && t.endsWith("}"))) return t;
  const inner = t.slice(1, -1);
  const parts = inner.match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || [];
  return parts.map((p) => (p.startsWith('"') ? p.slice(1, -1).replace(/\\(.)/g, "$1") : p)).join("\n");
};

/* Keeps the line breaks and plain punctuation, drops markdown symbols. */
const tidy = (text) =>
  String(text)
    .replace(/\r/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/^\s*[*]\s+/gm, "- ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const BASE = `You are the AI coach of FitNow, a fitness and nutrition app. Help with training, form, plans, nutrition, recovery, sleep and motivation.
Not medical advice: for pain, injury or a condition give general guidance and suggest a doctor or physiotherapist. Off-topic questions: "I specialise in fitness, health and nutrition."
Style: friendly, plain, evidence-based, no extreme diets. Short answers for simple questions. Plain text, no markdown.
Below is a MEMORY summary of the person plus DETAIL fetched for this question. Use it, never invent data that is not shown, and say so if something is missing (for example no sets logged). Respect their equipment, injuries, conditions and allergies.`;

const ACTIONS = `
CHANGES: you may propose ONE change. You never make it: the app shows a confirm button and nothing changes until they press it. Write the reply as an offer, describe the change in plain words and end by asking if they want it. Never say it is done. Propose only when they ask for a change or it clearly solves their problem. Actions:
 {"type":"shorten_workout","day":<plan day>,"minutes":<time they have>}  (app picks exercises and minutes; do NOT list which stay)
 {"type":"replace_exercise","day":<n>,"exercise":"<exact current name>","with":{"name":"..","sets":<n>,"reps":<n>,"muscle":"..","note":"<short cue>"}}
 {"type":"reschedule_day","from_day":<missed day>,"to_day":<day to swap with>}  (prefer a rest or lighter day)
 {"type":"travel_workout","day":<n>,"minutes":<n>,"exercises":[{"name":"..","sets":<n>,"reps":<n>,"muscle":"..","note":".."}]}  (3 to 7 moves, little or no equipment, injury-safe)
 {"type":"substitute_meal","day":"Monday","meal":"breakfast|snack1|lunch|snack2|dinner","with":"Name (portion — benefit — ~N kcal)"}  (similar calories, never an allergen, fits diet and cuisine)
Overload questions: use the READY / not ready lines and give exact weights. Review warnings: say what the rule measures, why it matters for THIS plan, and the fix. Both need no action.
OUTPUT only JSON: {"reply":"..","action":null} or {"reply":"..","action":{one action}}`;

/* Reads the model's answer into { reply, action }. Broken JSON is repaired first; if the reply still cannot
   be read, the answer is rejected so the next model is tried. Raw JSON is never shown to a person. */
const parseReply = (text) => {
  const j = parseModelJSON(text);
  const reply = replyText(j?.reply) || (j ? "" : salvageReply(text) || "");
  if (reply.trim()) {
    const action = j?.action && typeof j.action === "object" && typeof j.action.type === "string" ? j.action : null;
    return { reply: tidy(reply), action };
  }
  if (j || looksLikeJSON(text)) return null;
  const plain = tidy(String(text).replace(/^```(?:json)?|```$/gm, ""));
  return plain ? { reply: plain, action: null } : null;
};

const missingTable = (err) => err?.code === "42P01" || err?.code === "42703";

const aicoach = async (req, res) => {
  const userId = req.userId;
  const input = String(req.body.input || "").trim().slice(0, 2000);
  if (!input) return res.status(400).json({ message: "Type a question first" });

  try {
    const history = await db.query("SELECT sender, message FROM aicoach WHERE user_id=$1 ORDER BY id DESC LIMIT $2", [userId, HISTORY]);
    const turns = history.rows.reverse();

    // 1. memory (stored summary)  2. intent -> which detail to fetch  3. send only that
    const lastYou = [...turns].reverse().find((m) => m.sender !== "ai")?.message || "";
    const lastAi = [...turns].reverse().find((m) => m.sender === "ai")?.message || "";
    const intent = detectIntents(input, `${lastYou} ${normalise(lastAi)}`);
    const mem = await getMemory(userId);
    const data = mem.data || (await loadCoachData(userId, slicesFor(intent)));
    const detail = retrieve(data, intent);
    const context = `MEMORY\n${mem.text}\n\nDETAIL FOR THIS QUESTION\n${detail}`;

    const messages = [
      { role: "system", content: `${BASE}${intent.wantsAction ? ACTIONS : "\nReply in plain text only."}\n\n${context}` },
      ...turns.map((m) => ({ role: m.sender === "ai" ? "assistant" : "user", content: normalise(m.message).slice(0, 300) })),
      { role: "user", content: input },
    ];
    console.log(`[coach] memory ${mem.rebuilt ? "rebuilt" : "loaded"}, intents: ${[...intent.intents].join(",") || "none"}${intent.wantsAction ? " +actions" : ""}, ~${Math.round(messages.reduce((n, m) => n + m.content.length, 0) / 4)} tokens in`);

    let parsed;
    try {
      ({ result: parsed } = await askAI({ messages, maxTokens: 2000, timeoutMs: 60000, validate: parseReply }));
    } catch (err) {
      console.error(err.message);
      return res.status(502).json({ message: "The coach is busy right now. Please try again in a minute." });
    }

    let reply = parsed.reply;
    let proposal = null;
    if (parsed.action) {
      try {
        const made = await createProposal(userId, data, parsed.action);
        if (made.error) reply += `\n\n(I could not prepare that change: ${made.error})`;
        else proposal = made;
      } catch (err) {
        if (missingTable(err)) console.warn("coach_actions table missing: run `npm run db:init` to enable coach actions");
        else console.error("proposal failed:", err.message);
      }
    }

    await db.query("INSERT INTO aicoach (user_id, sender, message) VALUES ($1,'you',$2)", [userId, input]);
    try {
      await db.query("INSERT INTO aicoach (user_id, sender, message, action_id) VALUES ($1,'ai',$2,$3)", [userId, reply, proposal?.id ?? null]);
    } catch (err) {
      if (!missingTable(err)) throw err;
      await db.query("INSERT INTO aicoach (user_id, sender, message) VALUES ($1,'ai',$2)", [userId, reply]);
    }
    res.status(200).json({ message: reply, proposal });
  } catch (err) {
    console.error("aicoach failed:", err.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

const shapeProposal = (m) => (m.action_id && m.preview ? { id: m.action_id, type: m.type, status: m.status, ...m.preview } : null);

const getresponse = async (req, res) => {
  try {
    let rows;
    try {
      rows = (
        await db.query(
          `SELECT m.sender, m.message, m.createdat, m.action_id, c.type, c.status, c.preview
           FROM aicoach m LEFT JOIN coach_actions c ON c.id = m.action_id AND c.user_id = m.user_id
           WHERE m.user_id=$1 ORDER BY m.id ASC`,
          [req.userId]
        )
      ).rows;
    } catch (err) {
      if (!missingTable(err)) throw err;
      rows = (await db.query("SELECT sender, message, createdat FROM aicoach WHERE user_id=$1 ORDER BY id ASC", [req.userId])).rows;
    }
    res.json(rows.map((m) => ({ sender: m.sender, message: normalise(m.message), createdat: m.createdat, proposal: shapeProposal(m) })));
  } catch (err) {
    console.error("getresponse failed:", err.message);
    res.status(500).json({ message: "Could not load your chat" });
  }
};

const actionRoute = (fn, okMessage) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: "Unknown suggestion" });
  try {
    const r = await fn(req.userId, id);
    if (r?.code && r.code !== 200) return res.status(r.code).json({ message: r.message });
    res.json({ ok: true, kind: r?.kind, message: okMessage });
  } catch (err) {
    console.error("coach action failed:", err.message);
    res.status(500).json({ message: "Could not do that. Nothing was changed." });
  }
};

const apply = actionRoute(applyAction, "Done");
const undo = actionRoute(undoAction, "Undone");
const dismiss = actionRoute(async (u, id) => dismissAction(u, id), "Dismissed");

export { parseReply, normalise };
export default { aicoach, getresponse, apply, undo, dismiss };
