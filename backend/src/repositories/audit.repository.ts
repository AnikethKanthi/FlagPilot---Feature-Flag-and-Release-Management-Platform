import type { PoolClient } from "pg";
import { pool } from "../config/database.js";

export async function auditedTransaction<T>(
  actor: string, sourceId: string | undefined, write: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT set_config('flagpilot.operator_id', $1, true), set_config('flagpilot.source_audit_id', $2, true)",
      [actor, sourceId ?? ""],
    );
    const result = await write(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function list(projectId: string) {
  return (await pool.query(
    "SELECT * FROM audit_history WHERE project_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100",
    [projectId],
  )).rows;
}
