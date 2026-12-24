import { pool } from "../config/database.js";

export interface EvaluationInput {
  project_id: string;
  environment_id: string;
  flag_key: string;
  user_id: string;
}

export interface EvaluationRecord {
  default_state: boolean;
  configuration_id: string | null;
  enabled: boolean | null;
  rollout_percentage: number | null;
  targeting_rules: unknown;
}

export interface EvaluationResult {
  enabled: boolean;
  reason: string;
}

type Lookup = (input: EvaluationInput) => Promise<EvaluationRecord | undefined>;

async function lookup(input: EvaluationInput): Promise<EvaluationRecord | undefined> {
  const result = await pool.query<EvaluationRecord>(
    `SELECT f.default_state, c.id AS configuration_id,
            c.enabled, c.rollout_percentage, c.targeting_rules
     FROM feature_flags f
     JOIN environments e ON e.project_id = f.project_id AND e.id = $2
     LEFT JOIN flag_configurations c
       ON c.project_id = f.project_id AND c.flag_id = f.id AND c.environment_id = e.id
     WHERE f.project_id = $1 AND f.key = $3`,
    [input.project_id, input.environment_id, input.flag_key],
  );
  return result.rows[0];
}

function validInput(body: unknown): body is EvaluationInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some(key => !["project_id", "environment_id", "flag_key", "user_id"].includes(key))) return false;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return typeof input.project_id === "string" && uuid.test(input.project_id) &&
    typeof input.environment_id === "string" && uuid.test(input.environment_id) &&
    typeof input.flag_key === "string" && input.flag_key.length <= 200 &&
    /^[a-z][a-z0-9_-]*$/.test(input.flag_key) &&
    typeof input.user_id === "string" && input.user_id.trim().length > 0 &&
    input.user_id.length <= 200;
}

function bucket(input: EvaluationInput): number {
  const identity = JSON.stringify([input.project_id, input.environment_id, input.flag_key, input.user_id]);
  let hash = 2166136261;
  for (const character of identity) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16777619) >>> 0;
  }
  return hash % 100;
}

export async function evaluate(body: unknown, find: Lookup = lookup): Promise<EvaluationResult> {
  if (!validInput(body)) return { enabled: false, reason: "INVALID_INPUT" };
  try {
    const record = await find(body);
    if (!record) return { enabled: false, reason: "RESOURCE_NOT_FOUND" };
    if (record.configuration_id === null) {
      return { enabled: record.default_state === true, reason: "FLAG_DEFAULT" };
    }
    if (record.enabled !== true) return { enabled: false, reason: "ENVIRONMENT_DISABLED" };
    if (!Array.isArray(record.targeting_rules) || record.targeting_rules.length > 0) {
      return { enabled: false, reason: "UNSUPPORTED_TARGETING_RULES" };
    }
    const percentage = record.rollout_percentage;
    if (typeof percentage !== "number" || !Number.isInteger(percentage) || percentage < 0 || percentage > 100) {
      return { enabled: false, reason: "INVALID_CONFIGURATION" };
    }
    const enabled = bucket(body) < percentage;
    return { enabled, reason: enabled ? "ROLLOUT_INCLUDED" : "ROLLOUT_EXCLUDED" };
  } catch (error) {
    console.error("Feature evaluation failed:", error instanceof Error ? error.message : error);
    return { enabled: false, reason: "EVALUATION_ERROR" };
  }
}
