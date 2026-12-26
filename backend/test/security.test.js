import test, { mock, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET ||= "test-secret-for-the-security-tests-only";
process.env.API_KEY ||= "not-a-real-key";
mock.module("../database/database.js", { exports: { db: { query: async (sql) => ({ rows: sql.startsWith("SELECT password") ? [{ password: null }] : [] }), connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) } } });

const { JWT_SECRET, ALLOWED_ORIGINS } = await import("../config.js");
const { default: app } = await import("../app.js");
const { makeToken } = await import("../middleware/auth.js");

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const good = (id) => jwt.decode(makeToken(id, null)); // what a real token holds
const token = (id = 1, opts = {}) => jwt.sign({ id, v: good(id).v }, JWT_SECRET, { algorithm: "HS256", expiresIn: "1h", ...opts });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const call = (path, { method = "GET", auth, body, headers = {} } = {}) =>
  fetch(base + path, { method, headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...headers }, body: body ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined });

test("private routes need a valid token", async () => {
  assert.equal((await call("/diet/today")).status, 401);
  assert.equal((await call("/diet/today", { auth: "garbage" })).status, 401);
  assert.equal((await call("/streak/1")).status, 401);
});

test("forged tokens are refused: alg none, wrong secret, expired, other algorithm", async () => {
  const none = `${b64({ alg: "none", typ: "JWT" })}.${b64({ id: 1, v: good(1).v })}.`;
  assert.equal((await call("/diet/today", { auth: none })).status, 401);
  assert.equal((await call("/diet/today", { auth: jwt.sign({ id: 1, v: good(1).v }, "some-other-secret-entirely") })).status, 401);
  assert.equal((await call("/diet/today", { auth: token(1, { expiresIn: -10 }) })).status, 401);
  assert.equal((await call("/diet/today", { auth: jwt.sign({ id: 1, v: good(1).v }, JWT_SECRET, { algorithm: "HS512" }) })).status, 401);
  assert.notEqual((await call("/diet/today", { auth: token() })).status, 401);
});

test("someone else's user_id in the URL is forbidden", async () => {
  assert.equal((await call("/streak/2", { auth: token(1) })).status, 403);
  assert.notEqual((await call("/streak/1", { auth: token(1) })).status, 403);
});

test("ids in the URL must be plain numbers", async () => {
  const bad = ["abc", "1;DROP TABLE x", "-1", "1.5", "99999999999", "%00"];
  for (const v of bad) {
    assert.equal((await call(`/diet/hostel-menu/${encodeURIComponent(v)}`, { method: "PATCH", auth: token(), body: {} })).status, 400, v);
    assert.equal((await call(`/groups/${encodeURIComponent(v)}`, { auth: token() })).status, 400, v);
    assert.equal((await call(`/sets/1/${encodeURIComponent(v)}`, { method: "DELETE", auth: token() })).status, 400, v);
  }
});

test("CORS: PATCH is allowed from our own origin, nothing is granted to others", async () => {
  const ok = await call("/diet/hostel-menu/1", { method: "OPTIONS", headers: { Origin: ALLOWED_ORIGINS[0], "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "authorization,content-type" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), ALLOWED_ORIGINS[0]);
  assert.match(ok.headers.get("access-control-allow-methods"), /PATCH/);
  assert.match(ok.headers.get("access-control-allow-headers").toLowerCase(), /authorization/);
  const evil = await call("/diet/today", { headers: { Origin: "https://evil.example" }, auth: token() });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
});

test("request size: small by default, large only for progress photos", async () => {
  const big = JSON.stringify({ x: "a".repeat(200 * 1024) });
  const r = await call("/diet/preferences", { method: "PUT", auth: token(), body: big });
  assert.equal(r.status, 413);
  assert.deepEqual(await r.json(), { message: "That upload is too large" });
  assert.notEqual((await call("/photos/1", { method: "POST", auth: token(), body: big })).status, 413);
});

test("malformed JSON gets a JSON 400, unknown routes a JSON 404", async () => {
  const r = await call("/diet/preferences", { method: "PUT", auth: token(), body: "{not json" });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { message: "Bad request" });
  const nf = await call("/nope");
  assert.equal(nf.status, 404);
  assert.deepEqual(await nf.json(), { message: "Not found" });
});

test("headers: private data is never cached, no framework banner", async () => {
  const r = await call("/diet/today", { auth: token() });
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal(r.headers.get("x-powered-by"), null);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
});

test("write limiter: one signed-in user cannot flood writes, and others are unaffected", async () => {
  const a = token(77);
  let last;
  for (let i = 0; i < 95; i++) last = await call("/diet/meals/1/complete", { method: "POST", auth: a, body: {} });
  assert.equal(last.status, 429);
  assert.notEqual((await call("/diet/meals/1/complete", { method: "POST", auth: token(78), body: {} })).status, 429);
  // reads are not counted against the write limit
  assert.notEqual((await call("/diet/today", { auth: a })).status, 429);
});
