import type { PoolClient } from "pg";
import { auditedTransaction } from "./audit.repository.js";
import { cachedConfiguration } from "../services/cache.service.js";
import { pool } from "../config/database.js";

export interface ConfigurationInput {
  enabled?: boolean;
  rollout_percentage?: number;
  targeting_rules?: unknown[];
}

export async function create(projectId: string, key: string, name: string) {
  const result = await pool.query(
    "INSERT INTO environments (project_id, key, name) VALUES ($1, $2, $3) RETURNING *",
    [projectId, key, name],
  );
  return result.rows[0];
}

export async function list(projectId: string) {
  return (await pool.query(
    "SELECT * FROM environments WHERE project_id = $1 ORDER BY created_at, id",
    [projectId],
  )).rows;
}

export async function get(projectId: string, environmentId: string) {
  return (await pool.query(
    "SELECT * FROM environments WHERE project_id = $1 AND id = $2",
    [projectId, environmentId],
  )).rows[0];
}

export async function getConfiguration(projectId: string, environmentId: string, flagId: string) {
  return cachedConfiguration(
    projectId, ["configuration", environmentId.toLowerCase(), flagId.toLowerCase()],
    async () => (await pool.query(
      "SELECT * FROM flag_configurations WHERE project_id = $1 AND environment_id = $2 AND flag_id = $3",
      [projectId, environmentId, flagId],
    )).rows[0],
  );
}

export async function updateConfiguration(
  projectId: string, environmentId: string, flagId: string, input: ConfigurationInput, actor = "local-operator",
) {
  return auditedTransaction(actor, undefined, client =>
    persistConfiguration(client, projectId, environmentId, flagId, input));
}

export async function persistConfiguration(
  client: PoolClient, projectId: string, environmentId: string, flagId: string, input: ConfigurationInput,
) {
  const result = await client.query(
    `INSERT INTO flag_configurations
       (project_id, environment_id, flag_id, enabled, rollout_percentage, targeting_rules)
     SELECT $1, $2, id, COALESCE($4, default_state), COALESCE($5, 0), COALESCE($6::jsonb, '[]'::jsonb)
     FROM feature_flags WHERE project_id = $1 AND id = $3
     ON CONFLICT (flag_id, environment_id) DO UPDATE
     SET enabled = COALESCE($4, flag_configurations.enabled),
         rollout_percentage = COALESCE($5, flag_configurations.rollout_percentage),
         targeting_rules = COALESCE($6::jsonb, flag_configurations.targeting_rules),
         version = flag_configurations.version + 1,
         updated_at = now()
     RETURNING *`,
    [projectId, environmentId, flagId, input.enabled, input.rollout_percentage,
      input.targeting_rules === undefined ? null : JSON.stringify(input.targeting_rules)],
  );
  return result.rows[0];
}
