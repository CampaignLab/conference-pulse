import { readFile } from "fs/promises";
import { resolve } from "path";
import { Pool } from "pg";
import { SEED_PANELS } from "../src/lib/seed";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const pool = new Pool({ connectionString, ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false } });

try {
  await pool.query(await readFile(resolve("migrations/001_initial.sql"), "utf8"));
  for (const panel of SEED_PANELS) {
    await pool.query(
      `insert into panels (id, sort_order, tag, time_label, title, chair, comment_prompt, framing_question, speakers, published)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (id) do nothing`,
      [panel.id,panel.sortOrder,panel.tag,panel.timeLabel,panel.title,panel.chair,panel.commentPrompt,panel.framingQuestion,JSON.stringify(panel.speakers),panel.published],
    );
  }
  console.log("Database migrated and seed panels inserted.");
} finally { await pool.end(); }
