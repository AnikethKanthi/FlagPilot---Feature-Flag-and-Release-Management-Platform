import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { pool, verifyDatabase } from "./config/database.js";

const command = process.argv[2];
const root = new URL("../../database/", import.meta.url);

try {
  await verifyDatabase();
  if (command === "check") {
    console.info("PostgreSQL connection verified.");
  } else if (command === "migrate" || command === "seed") {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(184721093)");
      if (command === "migrate") {
        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
          name text PRIMARY KEY,
          checksum text NOT NULL,
          applied_at timestamptz NOT NULL DEFAULT now()
        )`);
        const directory = new URL("migrations/", root);
        const files = (await readdir(directory)).filter((name) => /^\d{3}_[a-z_]+\.sql$/.test(name)).sort();
        for (const name of files) {
          const sql = await readFile(new URL(name, directory), "utf8");
          const checksum = createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
          const applied = await client.query("SELECT checksum FROM schema_migrations WHERE name = $1", [name]);
          if (applied.rowCount) {
            if (applied.rows[0].checksum !== checksum) throw new Error(`Applied migration changed: ${name}`);
            continue;
          }
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
          console.info(`Applied ${name}`);
        }
      } else {
        await client.query(await readFile(new URL("seeds/sample_data.sql", root), "utf8"));
      }
      await client.query("COMMIT");
      console.info(`${command} completed.`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    throw new Error("Expected migrate, seed, or check.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
