import * as repository from "../repositories/audit.repository.js";
import { persistConfiguration } from "../repositories/environment.repository.js";
import { projectExists } from "../repositories/flag.repository.js";
import { EnvironmentError } from "./environment.service.js";
import { isRolloutPercentage } from "./rollout.service.js";

function validateId(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new EnvironmentError(400, "IDs must be UUIDs.");
  }
}

export async function list(projectId: string) {
  validateId(projectId);
  if (!await projectExists(projectId)) throw new EnvironmentError(404, "Project not found.");
  return repository.list(projectId);
}

export async function rollback(projectId: string, auditId: string, actor: string) {
  validateId(projectId);
  validateId(auditId);
  return repository.auditedTransaction(actor, auditId, async client => {
    const result = await client.query(
      "SELECT * FROM audit_history WHERE project_id = $1 AND id = $2 FOR SHARE",
      [projectId, auditId],
    );
    const entry = result.rows[0];
    if (!entry) throw new EnvironmentError(404, "Audit entry not found.");
    const state = entry.after_state;
    if (!entry.flag_id || !entry.environment_id || !state ||
        typeof state.enabled !== "boolean" || !isRolloutPercentage(state.rollout_percentage) ||
        !Array.isArray(state.targeting_rules)) {
      throw new EnvironmentError(409, "Audit entry has no restorable configuration.");
    }
    const configuration = await persistConfiguration(
      client, projectId, entry.environment_id, entry.flag_id,
      { enabled: state.enabled, rollout_percentage: state.rollout_percentage, targeting_rules: state.targeting_rules },
    );
    if (!configuration) throw new EnvironmentError(404, "Flag no longer exists.");
    return configuration;
  });
}
