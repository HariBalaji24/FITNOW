import test, { mock } from "node:test";
import assert from "node:assert/strict";

let calls = 0;
mock.module("../database/database.js", { exports: { db: { query: async () => ({ rows: [] }) } } });
mock.module("../utils/ai/client.js", {
  exports: { askAI: async ({ validate }) => { calls++; await new Promise((r) => setTimeout(r, 50)); return { result: validate("plan"), model: "fake" }; } },
});
const { cachedAI } = await import("../utils/ai/cache.js");

test("25 requests for the same plan at once make one AI call", async () => {
  const ask = () => cachedAI({ kind: "workout", prompt: "same answers", parse: (t) => [t], accept: (rows) => rows.length === 1 });
  const all = await Promise.all(Array.from({ length: 25 }, ask));
  assert.equal(calls, 1);
  assert.ok(all.every((r) => r.result[0] === "plan"));
});
