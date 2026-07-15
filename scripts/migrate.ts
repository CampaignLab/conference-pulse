import { readFile } from "fs/promises";
import { resolve } from "path";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const pool = new Pool({ connectionString, ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false } });

try {
  await pool.query(await readFile(resolve("migrations/001_initial.sql"), "utf8"));
  console.log("Database migrated and seed panels inserted.");
} finally { await pool.end(); }
