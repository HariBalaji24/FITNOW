import crypto from "crypto";
import { db } from "../../database/database.js";
import { askAI } from "./client.js";

/* Caches validated AI answers, keyed by the exact prompt. The prompt contains every input
   (age, goal, equipment, allergies...) and nothing personal like a name or email, so two
   people with the same answers share one result and the second skips the AI call.
   If the ai_cache table does not exist yet (run `npm run db:init`), caching is skipped and
   everything still works. */

const TTL_DAYS = 30;
const inflight = new Map(); // key -> promise, so identical simultaneous requests share one AI call
let tableMissing = false;

const keyFor = (kind, prompt) => crypto.createHash("sha256").update(`${kind}\n${prompt}`).digest("hex");

const skipCache = (err, what) => {
  if (err?.code === "42P01") {
    if (!tableMissing) console.warn("ai_cache table is missing, so AI results are not cached. Run: npm run db:init");
    tableMissing = true;
  } else {
    console.warn(`AI cache ${what} failed, continuing without it:`, err.message);
  }
};

async function lookup(key) {
  if (tableMissing) return null;
  try {
    const r = await db.query(
      `UPDATE ai_cache SET hits = hits + 1
       WHERE cache_key=$1 AND createdat > NOW() - ($2 || ' days')::interval
       RETURNING result`,
      [key, String(TTL_DAYS)]
    );
    return r.rows[0]?.result ?? null;
  } catch (err) {
    skipCache(err, "lookup");
    return null;
  }
}

async function store(key, kind, result, model) {
  if (tableMissing) return;
  try {
    await db.query(
      `INSERT INTO ai_cache (cache_key, kind, result, model) VALUES ($1, $2, $3, $4)
       ON CONFLICT (cache_key) DO UPDATE SET result=EXCLUDED.result, model=EXCLUDED.model, createdat=NOW(), hits=0`,
      [key, kind, JSON.stringify(result), model]
    );
  } catch (err) {
    skipCache(err, "save");
  }
}

/* Same as askAI for one prompt, but returns { result, cached }. `kind` names the cache bucket.
   - parse(text): turns the model's text into rows, or returns null to reject it.
   - accept(rows): true when rows are complete. It also guards cached rows, so an entry written
     under older rules is discarded instead of served. */
export async function cachedAI({ kind, prompt, parse, accept, ...opts }) {
  const key = keyFor(kind, prompt);

  const hit = await lookup(key);
  if (hit && accept(hit)) {
    console.log(`[AI cache] ${kind} HIT ${key.slice(0, 8)}`);
    return { result: hit, cached: true };
  }

  if (inflight.has(key)) return { result: await inflight.get(key), cached: true };

  const work = (async () => {
    const { result, model } = await askAI({
      messages: [{ role: "user", content: prompt }],
      validate: (text) => {
        const rows = parse(text);
        return rows && accept(rows) ? rows : null;
      },
      ...opts,
    });
    await store(key, kind, result, model);
    return result;
  })();
  inflight.set(key, work);
  try {
    return { result: await work, cached: false };
  } finally {
    inflight.delete(key);
  }
}
