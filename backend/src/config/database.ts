import pg from "pg";
import { environment } from "./environment.js";

export const pool = new pg.Pool({
  connectionString: environment.databaseUrl,
  connectionTimeoutMillis: 5000,
  max: 10,
});

pool.on("error", (error) => {
  console.error("PostgreSQL pool error:", error.message);
});

export async function verifyDatabase(): Promise<void> {
  await pool.query("SELECT 1");
}
