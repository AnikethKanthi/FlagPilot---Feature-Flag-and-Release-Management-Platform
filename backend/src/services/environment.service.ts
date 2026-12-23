import * as repository from "../repositories/environment.repository.js";
import * as flags from "../repositories/flag.repository.js";
import type { ConfigurationInput } from "../repositories/environment.repository.js";

export class EnvironmentError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function validateId(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new EnvironmentError(400, "IDs must be UUIDs.");
  }
}

async function requireProject(projectId: string): Promise<void> {
  validateId(projectId);
  if (!await flags.projectExists(projectId)) throw new EnvironmentError(404, "Project not found.");
}

function objectBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new EnvironmentError(400, "Expected a JSON object.");
  }
  return body as Record<string, unknown>;
}

export async function create(projectId: string, body: unknown) {
  const values = objectBody(body);
  const names: Record<string, string> = {
    development: "Development", staging: "Staging", production: "Production",
  };
  if (Object.keys(values).some(key => key !== "key") ||
      typeof values.key !== "string" || !Object.hasOwn(names, values.key)) {
    throw new EnvironmentError(400, "key must be development, staging, or production.");
  }
  await requireProject(projectId);
  return repository.create(projectId, values.key, names[values.key]);
}

export async function list(projectId: string) {
  await requireProject(projectId);
  return repository.list(projectId);
}

export async function get(projectId: string, environmentId: string) {
  validateId(environmentId);
  await requireProject(projectId);
  const environment = await repository.get(projectId, environmentId);
  if (!environment) throw new EnvironmentError(404, "Environment not found.");
  return environment;
}

async function requireRelationship(projectId: string, environmentId: string, flagId: string) {
  validateId(flagId);
  await get(projectId, environmentId);
  const flag = await flags.get(projectId, flagId);
  if (!flag) throw new EnvironmentError(404, "Flag not found.");
  return flag;
}

export async function getConfiguration(projectId: string, environmentId: string, flagId: string) {
  const flag = await requireRelationship(projectId, environmentId, flagId);
  const configuration = await repository.getConfiguration(projectId, environmentId, flagId);
  return configuration ?? {
    project_id: projectId, environment_id: environmentId, flag_id: flagId,
    enabled: flag.default_state, rollout_percentage: 0, targeting_rules: [], version: 0,
  };
}

export async function updateConfiguration(
  projectId: string, environmentId: string, flagId: string, body: unknown,
) {
  const values = objectBody(body);
  const fields = Object.keys(values);
  if (!fields.length || fields.some(field => !["enabled", "rollout_percentage", "targeting_rules"].includes(field))) {
    throw new EnvironmentError(400, "Provide enabled, rollout_percentage, or targeting_rules.");
  }
  if ("enabled" in values && typeof values.enabled !== "boolean") {
    throw new EnvironmentError(400, "enabled must be a boolean.");
  }
  if ("rollout_percentage" in values &&
      (typeof values.rollout_percentage !== "number" || !Number.isInteger(values.rollout_percentage) ||
       values.rollout_percentage < 0 || values.rollout_percentage > 100)) {
    throw new EnvironmentError(400, "rollout_percentage must be an integer between 0 and 100.");
  }
  if ("targeting_rules" in values && !Array.isArray(values.targeting_rules)) {
    throw new EnvironmentError(400, "targeting_rules must be an array.");
  }
  await requireRelationship(projectId, environmentId, flagId);
  const configuration = await repository.updateConfiguration(
    projectId, environmentId, flagId, values as ConfigurationInput,
  );
  if (!configuration) throw new EnvironmentError(404, "Flag not found.");
  return configuration;
}
