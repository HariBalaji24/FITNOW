/* Reading what a language model sends back. Free models often wrap JSON in code fences, leave a raw line
   break inside a string, add a trailing comma, or get cut off at the token limit. Strict JSON.parse
   rejects all of those, so each is repaired here before giving up. */

const stripFences = (t) => String(t ?? "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();

/* Walks the text from the first "{" and returns the object text and whether it was closed. */
function scanObject(text) {
  const start = text.indexOf("{");
  if (start === -1) return null;
  const stack = [];
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") stack.push(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") {
      stack.pop();
      if (stack.length === 0) return { text: text.slice(start, i + 1), closed: true };
    }
  }
  // Ran out of text: the answer was cut off. Close whatever is still open.
  return { text: text.slice(start) + (inStr ? '"' : "") + stack.reverse().join(""), closed: false };
}

/* Escapes raw line breaks and tabs that sit inside strings, and drops trailing commas. */
function repair(s) {
  let out = "";
  let inStr = false;
  let esc = false;
  for (const c of s) {
    if (inStr) {
      if (esc) {
        esc = false;
        out += c;
      } else if (c === "\\") {
        esc = true;
        out += c;
      } else if (c === '"') {
        inStr = false;
        out += c;
      } else if (c === "\n") out += "\\n";
      else if (c === "\r") out += "";
      else if (c === "\t") out += "\\t";
      else out += c;
    } else {
      if (c === '"') inStr = true;
      out += c;
    }
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

/* The first JSON object in the text, or null. Never throws. */
export function parseModelJSON(text) {
  const found = scanObject(stripFences(text));
  if (!found) return null;
  for (const candidate of [found.text, repair(found.text)]) {
    try {
      const v = JSON.parse(candidate);
      if (v && typeof v === "object" && !Array.isArray(v)) return v;
    } catch {
      /* try the next repair */
    }
  }
  return null;
}

/* Pulls just the "reply" text out of something that looks like JSON but will not parse. */
export function salvageReply(text) {
  const m = stripFences(text).match(/"reply"\s*:\s*"((?:[^"\\]|\\[\s\S])*)"/);
  if (!m) return null;
  try {
    return JSON.parse(`"${m[1].replace(/\r/g, "").replace(/\n/g, "\\n")}"`);
  } catch {
    return m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
}

/* True for text that is JSON, however broken: it must never be shown to a person as a message. */
export const looksLikeJSON = (text) => /^\s*(?:```(?:json)?\s*)?\{\s*"[^"]*"\s*:/.test(String(text ?? ""));

/* A model's "reply" can be a string, or a list of lines. */
export function replyText(v) {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string").join("\n");
  return "";
}
