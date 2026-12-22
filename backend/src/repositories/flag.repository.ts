import { pool } from "../config/database.js";

export interface FlagInput {
  name: string;
  key: string;
  description: string;
  default_state: boolean;
}

export async function projectExists(projectId: string): Promise<boolean> {
  const result = await pool.query("SELECT 1 FROM projects WHERE id = $1", [projectId]);
  return result.rowCount === 1;
}

export async function create(projectId: string, input: FlagInput) {
  const result = await pool.query(
    "INSERT INTO feature_flags (project_id, name, key, description, default_state) VALUES ($1, $2, $3, $4, $5) RETURNING *",
    [projectId, input.name, input.key, input.description, input.default_state],
  );
  return result.rows[0];
}

export async function list(projectId: string) {
  const result = await pool.query(
    "SELECT * FROM feature_flags WHERE project_id = $1 ORDER BY created_at, id",
    [projectId],
  );
  return result.rows;
}

export async function get(projectId: string, id: string) {
  const result = await pool.query(
    "SELECT * FROM feature_flags WHERE project_id = $1 AND id = $2",
    [projectId, id],
  );
  return result.rows[0];
}

export async function update(projectId: string, id: string, input: Partial<FlagInput>) {
  const result = await pool.query(
    "UPDATE feature_flags SET name = COALESCE($3, name), key = COALESCE($4, key), description = COALESCE($5, description), default_state = COALESCE($6, default_state) WHERE project_id = $1 AND id = $2 RETURNING *",
    [projectId, id, input.name, input.key, input.description, input.default_state],
  );
  return result.rows[0];
}

export async function remove(projectId: string, id: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM feature_flags WHERE project_id = $1 AND id = $2",
    [projectId, id],
  );
  return result.rowCount === 1;
}
