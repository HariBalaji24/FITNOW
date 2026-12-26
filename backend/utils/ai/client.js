import "dotenv/config";
import OpenAI from "openai";

/* One place for every AI call (workout plan, diet plan, AI coach).
   It asks OpenRouter which models are free right now, ranks them, and tries
   them one after another until one gives an answer that passes `validate`. */

const BASE_URL = "https://openrouter.ai/api/v1";
const MAX_MODELS = 20;
const CACHE_MS = 60 * 60 * 1000; // refresh the free list hourly

const client = new OpenAI({
  baseURL: BASE_URL,
  apiKey: process.env.API_KEY,
  maxRetries: 0, // we do our own fallback instead of retrying the same model
  defaultHeaders: {
    "HTTP-Referer": process.env.SITE_URL || "http://localhost:5173",
    "X-Title": "FitNow",
  },
});

/* The free models we choose to use, best first. Matched as substrings against live free model ids.
   Anything else that happens to be free is tried only after all of these. Embedding, reranking,
   routing and scoring models are not chat models and are filtered out below. */
const PREFER = [
  "nemotron-3-ultra",
  "ernie-5.5",
  "nemotron-3.5-super",
  "gemma-4-31b",
  "nemotron-3.5-lightning",
  "gemma-4-26b",
  "nemotron-3-nano-omni",
  "flint",
  "scaledown/toolcall", // tool-calling model: reliable JSON, plainer prose, so it comes late
  "lfm3",
];

/* Used only when OpenRouter's model list cannot be fetched. */
const STATIC_FALLBACK = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "baidu/ernie-5.5-flash-preview:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "recursive/flint-v1.0:free",
  "scaledown/toolcall:free",
];

const ROUTER = "openrouter/free"; // OpenRouter's own "pick any free model" router, always last

let cache = { at: 0, ids: [] };
let lastGood = null; // the model that worked most recently goes first next time

/* Parameter count from the id, e.g. "gemma-4-31b-it" -> 31. null when unknown. */
const sizeB = (id) => {
  const m = id.match(/(\d+(?:\.\d+)?)b(?![a-z])/i);
  return m ? Number(m[1]) : null;
};

const rank = (id) => {
  const i = PREFER.findIndex((p) => id.includes(p));
  return i === -1 ? PREFER.length : i;
};

export async function freeModels() {
  if (cache.ids.length && Date.now() - cache.at < CACHE_MS) return cache.ids;

  let ids = [];
  try {
    const res = await fetch(`${BASE_URL}/models`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { data } = await res.json();
    ids = data
      .filter((m) => {
        const free = m.id.endsWith(":free") || (Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0);
        const textOut = (m.architecture?.output_modalities ?? ["text"]).join() === "text";
        const small = sizeB(m.id) !== null && sizeB(m.id) < 7; // tiny models cannot hold the table format
        return free && textOut && !small && m.id !== ROUTER && !/lyria|image|audio|embed|rerank|decider|span-01/i.test(m.id);
      })
      .sort((a, b) => rank(a.id) - rank(b.id) || b.created - a.created)
      .map((m) => m.id);
  } catch (err) {
    console.warn("Could not fetch the OpenRouter model list, using the built-in one:", err.message);
  }

  if (ids.length === 0) ids = STATIC_FALLBACK;
  ids = [...new Set([...ids, ROUTER])];
  // keep the router as the final fallback even when the list is capped
  ids = [...ids.filter((i) => i !== ROUTER).slice(0, MAX_MODELS - 1), ROUTER];

  cache = { at: Date.now(), ids };
  return ids;
}

/* One request to one model. Reasoning is switched off because free "thinking" models
   otherwise spend the whole token budget thinking and return an empty answer.
   A model that refuses to run without reasoning is retried with it on and a bigger budget. */
async function callModel(model, messages, maxTokens, timeoutMs) {
  const run = (extra, tokens) =>
    client.chat.completions.create({ model, max_tokens: tokens, messages, ...extra }, { timeout: timeoutMs });
  let completion;
  try {
    completion = await run({ reasoning: { enabled: false } }, maxTokens);
  } catch (err) {
    if (err?.status !== 400) throw err;
    completion = await run({}, maxTokens * 4);
  }
  const text = completion.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`empty answer (${completion.choices?.[0]?.finish_reason || "no reason"})`);
  return text;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Ask for a completion, falling through the free models until one works.
   - messages: chat messages for the model
   - validate: optional (text) => result. Throw or return a falsy value to reject the answer.
   Resolves { model, text, result }. Rejects only when every model has failed, twice over
   if the failures were rate limits (free models are often only busy for a few seconds). */
/* Prints what is happening to an AI request, so you can follow it in the server console.
   Set AI_DEBUG=1 in .env to print the full reply instead of a short preview. */
const FULL = process.env.AI_DEBUG === "1";
const preview = (text) => {
  const one = String(text).replace(/\s+/g, " ").trim();
  return FULL || one.length <= 300 ? one : `${one.slice(0, 300)}... (${one.length} characters, set AI_DEBUG=1 to see all)`;
};
let requestNo = 0;

export async function askAI({ messages, maxTokens = 2000, validate, timeoutMs = 60000 }) {
  const ids = await freeModels();
  const order = lastGood && ids.includes(lastGood) ? [lastGood, ...ids.filter((i) => i !== lastGood)] : ids;
  const failures = [];
  const tag = `[AI #${++requestNo}]`;
  const started = Date.now();
  const question = String(messages[messages.length - 1]?.content ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  console.log(`${tag} started: "${question}${question.length >= 80 ? "..." : ""}" (${order.length} models available, best first: ${order[0]})`);

  for (let pass = 0; pass < 2; pass++) {
    let busy = false;
    for (const model of order) {
      try {
        const text = await callModel(model, messages, maxTokens, timeoutMs);
        const result = validate ? validate(text) : text;
        if (!result) throw new Error("answer failed validation");
        lastGood = model;
        console.log(`${tag} SUCCESS with ${model} after ${((Date.now() - started) / 1000).toFixed(1)}s, tried ${failures.length + 1} model(s)`);
        console.log(`${tag} reply: ${preview(text)}`);
        return { model, text, result };
      } catch (err) {
        if ([429, 502, 503, 529].includes(err?.status)) busy = true;
        const why = err?.status ? `HTTP ${err.status}` : err?.message || "error";
        console.warn(`${tag} ${model} skipped: ${why}`);
        failures.push(`${model}: ${why}`);
      }
    }
    if (!busy) break;
    console.warn(`${tag} free models are busy, trying the list once more in 8 seconds`);
    await sleep(8000);
  }
  console.error(`${tag} FAILED after ${((Date.now() - started) / 1000).toFixed(1)}s: all ${order.length} models failed`);
  throw new Error(`All ${order.length} free models failed. ${failures.slice(0, 3).join(" | ")}`);
}
