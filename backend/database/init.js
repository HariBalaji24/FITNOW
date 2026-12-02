// Creates every table in your Neon database. Run once: npm run db:init
import fs from "fs";
import { fileURLToPath } from "url";
import path from "path";
import { db } from "./database.js";
import { seedFoods } from "./seedfoods.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(dir, "schema.sql"), "utf8");

try {
  await db.query(sql);
  console.log("Schema is ready.");
  console.log(`Food catalogue ready: ${await seedFoods(db)} foods.`);
} catch (err) {
  console.error("Schema setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
