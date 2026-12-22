import * as repository from "../repositories/flag.repository.js";
import type { FlagInput } from "../repositories/flag.repository.js";

export class FlagError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function validateId(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new FlagError(400, "Project and flag IDs must be UUIDs.");
  }
}

async function requireProject(projectId: string): Promise<void> {
  validateId(projectId);
  if (!await repository.projectExists(projectId)) {
    throw new FlagError(404, "Project not found.");
  }
}

function validate(body: unknown, partial: boolean): Partial<FlagInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new FlagError(400, "Expected a JSON object.");
  }
  const values = body as Record<string, unknown>;
  const fields = Object.keys(values);
  if (!fields.length || fields.some(field => !["name", "key", "description", "default_state"].includes(field))) {
    throw new FlagError(400, "Provide name, key, description, or default_state fields.");
  }
  const input: Partial<FlagInput> = {};
  for (const field of ["name", "key", "description"] as const) {
    const value = values[field];
    if (value === undefined) {
      if (!partial && field !== "description") {
        throw new FlagError(400, field + " is required.");
      }
      continue;
    }
    if (typeof value !== "string" || value.length > (field === "description" ? 5000 : 200)) {
      throw new FlagError(400, field + " must be a string within the allowed length.");
    }
    input[field] = value.trim();
    if (field !== "description" && !input[field]) {
      throw new FlagError(400, field + " cannot be empty.");
    }
  }
  if (input.key !== undefined && !/^[a-z][a-z0-9_-]*$/.test(input.key)) {
    throw new FlagError(400, "Invalid flag key.");
  }
  if ("default_state" in values) {
    if (typeof values.default_state !== "boolean") {
      throw new FlagError(400, "default_state must be a boolean.");
    }
    input.default_state = values.default_state;
  }
  return input;
}

export async function create(projectId: string, body: unknown) {
  const input = validate(body, false);
  await requireProject(projectId);
  return repository.create(projectId, {
    name: input.name!,
    key: input.key!,
    description: input.description ?? "",
    default_state: input.default_state ?? false,
  });
}

export async function list(projectId: string) {
  await requireProject(projectId);
  return repository.list(projectId);
}

export async function get(projectId: string, id: string) {
  validateId(id);
  await requireProject(projectId);
  const flag = await repository.get(projectId, id);
  if (!flag) throw new FlagError(404, "Flag not found.");
  return flag;
}

export async function update(projectId: string, id: string, body: unknown) {
  validateId(id);
  const input = validate(body, true);
  await requireProject(projectId);
  const flag = await repository.update(projectId, id, input);
  if (!flag) throw new FlagError(404, "Flag not found.");
  return flag;
}

export async function remove(projectId: string, id: string) {
  validateId(id);
  await requireProject(projectId);
  if (!await repository.remove(projectId, id)) {
    throw new FlagError(404, "Flag not found.");
  }
}
