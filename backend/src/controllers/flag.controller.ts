import type { RequestHandler } from "express";
import * as service from "../services/flag.service.js";

type FlagParams = { projectId: string; id: string };

export const create: RequestHandler<FlagParams> = async (request, response) => {
  response.status(201).json({ data: await service.create(request.params.projectId, request.body) });
};

export const list: RequestHandler<FlagParams> = async (request, response) => {
  response.json({ data: await service.list(request.params.projectId) });
};

export const get: RequestHandler<FlagParams> = async (request, response) => {
  response.json({ data: await service.get(request.params.projectId, request.params.id) });
};

export const update: RequestHandler<FlagParams> = async (request, response) => {
  response.json({ data: await service.update(request.params.projectId, request.params.id, request.body) });
};

export const remove: RequestHandler<FlagParams> = async (request, response) => {
  await service.remove(request.params.projectId, request.params.id);
  response.status(204).end();
};
