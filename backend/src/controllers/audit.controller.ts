import type { RequestHandler } from "express";
import * as service from "../services/audit.service.js";
import { localOperator } from "../utils/operator.js";
import { EnvironmentError } from "../services/environment.service.js";

type Params = { projectId: string; auditId: string };

export const list: RequestHandler<Params> = async (request, response) => {
  response.json({ data: await service.list(request.params.projectId) });
};

export const rollback: RequestHandler<Params> = async (request, response) => {
  if (request.body !== undefined &&
      (!request.body || typeof request.body !== "object" || Array.isArray(request.body) ||
       Object.keys(request.body).length > 0)) {
    throw new EnvironmentError(400, "Rollback accepts an empty JSON object.");
  }
  response.json({ data: await service.rollback(
    request.params.projectId, request.params.auditId, localOperator(request),
  ) });
};
