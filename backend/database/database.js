import dotenv from "dotenv";
import ws from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";

dotenv.config();

// Neon's driver talks to the database over a WebSocket on port 443 (HTTPS).
// Plain Postgres uses port 5432, which many networks (home ISPs, colleges,
// offices, some antivirus firewalls) block, giving ETIMEDOUT.
neonConfig.webSocketConstructor = ws;

// Neon: paste the connection string from the Neon dashboard into DATABASE_URL.
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add your Neon connection string to backend/.env");
}

// Same API as pg's Pool, so db.query(...) works everywhere else unchanged.
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000, // a suspended Neon compute can take a few seconds to wake
});

db.on("error", (err) => console.error("⚠️ DB Error:", err.message));

export { db };
