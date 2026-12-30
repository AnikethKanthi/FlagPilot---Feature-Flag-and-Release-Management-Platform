import { localOperator } from "../utils/operator.js";
import type { RequestHandler } from "express";
import * as service from "../services/environment.service.js";

type Params = { projectId: string; environmentId: string; flagId: string };

export const create: RequestHandler<Params> = async (request, response) => {
  response.status(201).json({ data: await service.create(request.params.projectId, request.body) });
};

export const list: RequestHandler<Params> = async (request, response) => {
  response.json({ data: await service.list(request.params.projectId) });
};

export const get: RequestHandler<Params> = async (request, response) => {
  response.json({ data: await service.get(request.params.projectId, request.params.environmentId) });
};

export const getConfiguration: RequestHandler<Params> = async (request, response) => {
  const { projectId, environmentId, flagId } = request.params;
  response.json({ data: await service.getConfiguration(projectId, environmentId, flagId) });
};

export const updateConfiguration: RequestHandler<Params> = async (request, response) => {
  const { projectId, environmentId, flagId } = request.params;
  response.json({ data: await service.updateConfiguration(projectId, environmentId, flagId, request.body, localOperator(request)) });
};
