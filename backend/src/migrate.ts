import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pool } from "./db.js";

async function main() {
  const directory = resolve(process.cwd(), "migrations");
  const files = (await readdir(directory)).filter(name => /^\d+_[a-z0-9_-]+\.sql$/i.test(name)).sort();
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  for (const filename of files) {
    const existing = await pool.query("SELECT 1 FROM schema_migrations WHERE filename = $1", [filename]);
    if (existing.rowCount) continue;
    const sql = await readFile(resolve(directory, filename), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [filename]);
      await client.query("COMMIT");
      console.log(`Applied migration: ${filename}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
  }
  await pool.end();
}

main().catch(error => {
  console.error("Database migration failed", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
