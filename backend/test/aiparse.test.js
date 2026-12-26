import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { parseModelJSON, salvageReply, looksLikeJSON } from "../utils/ai/parse.js";

process.env.API_KEY ||= "not-a-real-key";
mock.module("../database/database.js", { exports: { db: { query: async () => ({ rows: [] }) } } });
const { parseReply, normalise } = await import("../controller/aicoachcontroller.js");

const action = { type: "travel_workout", day: 3, minutes: 15, exercises: [{ name: "Band Pull-Apart", sets: 2, reps: 15, muscle: "rear delt", note: "slow tempo" }] };
const REPLY = "Today is a planned rest day (Day 3), so the programme doesn't schedule any lifting. A 15-minute mobility routine (band pull-aparts, bird-dogs, glute bridges) is perfect. Want me to swap today's rest for it?";

test("clean JSON parses", () => {
  const r = parseReply(JSON.stringify({ reply: REPLY, action }));
  assert.equal(r.reply, REPLY);
  assert.equal(r.action.type, "travel_workout");
});

test("JSON in a code fence, with chatter around it", () => {
  const r = parseReply("Sure! Here you go:\n```json\n" + JSON.stringify({ reply: REPLY, action }, null, 2) + "\n```\nHope that helps.");
  assert.equal(r.reply, REPLY);
  assert.equal(r.action.day, 3);
});

test("raw line breaks inside the reply string no longer break parsing", () => {
  const text = `{"reply": "Line one.\nLine two, with a comma.", "action": ${JSON.stringify(action)}}`;
  const r = parseReply(text);
  assert.equal(r.reply, "Line one.\nLine two, with a comma.");
  assert.equal(r.action.type, "travel_workout");
});

test("trailing commas are tolerated", () => {
  const r = parseReply(`{"reply": "Hello there", "action": null,}`);
  assert.equal(r.reply, "Hello there");
  assert.equal(r.action, null);
});

test("an answer cut off at the token limit still gives the reply", () => {
  const r = parseReply(`{"reply": "Eat more protein today.", "action": {"type": "travel_workout", "day": 3, "exercises": [{"name": "Bird-Dog", "sets"`);
  assert.equal(r.reply, "Eat more protein today.");
});

test("reply given as a list of lines", () => {
  const r = parseReply(JSON.stringify({ reply: ["First point.", "Second point."], action: null }));
  assert.equal(r.reply, "First point.\nSecond point.");
});

test("JSON with no readable reply is rejected so the next model is tried, never shown raw", () => {
  assert.equal(parseReply(`{"action": {"type": "travel_workout"}}`), null);
  assert.equal(parseReply(`{"reply": ""}`), null);
});

test("plain text from a model that ignored the format is still shown", () => {
  const r = parseReply("Drink water and sleep well.");
  assert.equal(r.reply, "Drink water and sleep well.");
  assert.equal(r.action, null);
});

test("markdown symbols are stripped from replies", () => {
  assert.equal(parseReply(JSON.stringify({ reply: "**Bold** tip\n# Heading", action: null })).reply, "Bold tip\nHeading");
});

test("history: a message saved as raw JSON is turned back into its words, not split on commas", () => {
  const saved = JSON.stringify({ reply: REPLY, action });
  assert.equal(normalise(saved), REPLY);
  // and a saved one that was never valid JSON
  const broken = `{"reply": "Rest day (Day 3), so no lifting.\nTry mobility.", "action": {"type": "travel_workout", "exercises": [`;
  assert.equal(normalise(broken), "Rest day (Day 3), so no lifting.\nTry mobility.");
});

test("history: old Postgres array literal messages still work", () => {
  assert.equal(normalise('{"line one","line two"}'), "line one\nline two");
});

test("helpers", () => {
  assert.equal(looksLikeJSON('{"reply":"x"}'), true);
  assert.equal(looksLikeJSON("Hello {world}"), false);
  assert.equal(parseModelJSON("no json here"), null);
  assert.equal(salvageReply('{"reply": "a \\"quoted\\" word", "x": }'), 'a "quoted" word');
});
