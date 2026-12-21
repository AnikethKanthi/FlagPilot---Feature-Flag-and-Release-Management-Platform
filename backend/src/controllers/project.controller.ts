import type { RequestHandler } from "express";
import * as service from "../services/project.service.js";

export const create: RequestHandler = async (req,res) => {
  res.status(201).json({data:await service.create(req.body)});
};
export const list: RequestHandler = async (_req,res) => {
  res.json({data:await service.list()});
};
export const update: RequestHandler<{id:string}> = async (req,res) => {
  res.json({data:await service.update(req.params.id,req.body)});
};
export const remove: RequestHandler<{id:string}> = async (req,res) => {
  await service.remove(req.params.id);
  res.status(204).end();
};
