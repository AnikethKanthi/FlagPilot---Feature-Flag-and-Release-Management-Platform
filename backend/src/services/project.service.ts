import * as repository from "../repositories/project.repository.js";
import type { ProjectInput } from "../repositories/project.repository.js";

export class ProjectError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

function validateId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new ProjectError(400, "Project ID must be a UUID.");
  }
}

function validate(body: unknown, partial: boolean): Partial<ProjectInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ProjectError(400, "Expected a JSON object.");
  const values = body as Record<string, unknown>;
  const fields = Object.keys(values);
  if (!fields.length || fields.some(field => !["name","key","description"].includes(field))) throw new ProjectError(400, "Provide name, key, or description fields.");
  const input: Partial<ProjectInput> = {};
  for (const field of ["name","key","description"] as const) {
    const value = values[field];
    if (value === undefined) {
      if (!partial && field !== "description") throw new ProjectError(400, field + " is required.");
      continue;
    }
    if (typeof value !== "string" || value.length > (field === "description" ? 5000 : 200)) throw new ProjectError(400, field + " must be a string within the allowed length.");
    input[field] = value.trim();
    if (field !== "description" && !input[field]) throw new ProjectError(400, field + " cannot be empty.");
  }
  if (input.key !== undefined && !/^[a-z][a-z0-9_-]*$/.test(input.key)) throw new ProjectError(400, "Invalid project key.");
  return input;
}

export async function create(body: unknown) {
  const input = validate(body,false);
  return repository.create({name:input.name!,key:input.key!,description:input.description ?? ""});
}
export const list = repository.list;

export async function update(id: string, body: unknown) {
  validateId(id);
  const project = await repository.update(id,validate(body,true));
  if (!project) throw new ProjectError(404,"Project not found.");
  return project;
}

export async function remove(id: string) {
  validateId(id);
  if (!await repository.remove(id)) throw new ProjectError(404,"Project not found.");
}
