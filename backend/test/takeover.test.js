import test, { mock, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

/* Sign-up does not check that an email is yours. These tests make sure that a stranger who signed up with
   your email is shut out the moment you sign in with Google. */
process.env.JWT_SECRET ||= "test-secret-for-the-takeover-tests-only";
process.env.API_KEY ||= "not-a-real-key";

const users = [];
const db = {
  query: async (sql, p = []) => {
    if (sql.startsWith("INSERT INTO userdetails")) {
      users.push({ user_id: users.length + 1, name: p[0], email: p[1], password: p[2] ?? null });
      return { rows: [users.at(-1)] };
    }
    if (sql.startsWith("UPDATE userdetails SET password=NULL")) users.find((u) => u.user_id === p[0]).password = null;
    if (/FROM userdetails WHERE lower\(email\)/.test(sql)) return { rows: users.filter((u) => u.email === p[0]).map((u) => ({ ...u })) };
    if (/FROM userdetails WHERE user_id/.test(sql)) return { rows: users.filter((u) => u.user_id === p[0]).map((u) => ({ ...u })) };
    return { rows: [] };
  },
};
let google = {};
mock.module("../database/database.js", { exports: { db } });
mock.module("../utils/googleconfig.js", { exports: { oauth2client: { getToken: async () => ({ tokens: { access_token: "x" } }) } } });
mock.module("axios", { exports: { default: { get: async () => ({ data: google }) } } });
const { JWT_SECRET } = await import("../config.js");
const { default: app } = await import("../app.js");

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const send = async (path, { token, body } = {}) => {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

test("Google sign-in shuts out whoever signed up with that email first", async () => {
  const stranger = (await send("/signin", { body: { name: "X", email: "owner@example.com", password: "stranger1" } })).body;
  assert.equal((await send("/getid", { token: stranger.token })).status, 200);

  google = { email: "Owner@example.com", name: "Owner", verified_email: true };
  const owner = (await send("/google?code=x")).body;
  assert.equal(owner.userid, stranger.userid);

  assert.equal((await send("/getid", { token: owner.token })).status, 200);
  assert.equal((await send("/getid", { token: stranger.token })).status, 401);
  assert.equal((await send("/login", { body: { email: "owner@example.com", password: "stranger1" } })).status, 401);
});

test("password sign-in still works for everyone else, and Google sign-in twice keeps both sessions", async () => {
  await send("/signin", { body: { name: "B", email: "b@example.com", password: "secret12" } });
  const again = await send("/login", { body: { email: "b@example.com", password: "secret12" } });
  assert.equal((await send("/getid", { token: again.body.token })).status, 200);

  google = { email: "c@example.com", name: "C", verified_email: true };
  const phone = (await send("/google?code=x")).body.token;
  const laptop = (await send("/google?code=x")).body.token;
  assert.equal((await send("/getid", { token: phone })).status, 200);
  assert.equal((await send("/getid", { token: laptop })).status, 200);
});

test("an email Google has not verified, and a token without a mark, are refused", async () => {
  google = { email: "b@example.com", name: "Not B", verified_email: false };
  assert.equal((await send("/google?code=x")).status, 400);
  assert.equal((await send("/getid", { token: jwt.sign({ id: 1 }, JWT_SECRET) })).status, 401);
});
