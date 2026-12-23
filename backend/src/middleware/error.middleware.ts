import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler } from "express";
import { EnvironmentError } from "../services/environment.service.js";
import { FlagError } from "../services/flag.service.js";
import { ProjectError } from "../services/project.service.js";

export const errorHandler: ErrorRequestHandler = (error: unknown,_request,response,next) => {
  if (response.headersSent) { next(error); return; }
  if (error instanceof ProjectError || error instanceof FlagError || error instanceof EnvironmentError) {
    response.status(error.status).json({error:{message:error.message}});
    return;
  }
  const failure = error as {code?:string;status?:unknown;statusCode?:unknown;constraint?:string} | null;
  if (failure?.code === "23505" && failure.constraint?.startsWith("feature_flags_")) {
    response.status(409).json({error:{message:"A flag with this key already exists in this project."}});
    return;
  }
  if (failure?.code === "23505" && failure.constraint?.startsWith("environments_")) {
    response.status(409).json({error:{message:"Environment already exists in this project."}});
    return;
  }
  if (failure?.code === "23505") {
    response.status(409).json({error:{message:"A project with this name or key already exists."}});
    return;
  }
  if (failure?.code === "23503" && (failure.constraint === "feature_flags_project_id_fkey" || failure.constraint === "environments_project_id_fkey")) {
    response.status(404).json({error:{message:"Project not found."}});
    return;
  }
  if (failure?.code === "23503" && failure.constraint?.startsWith("flag_configurations_")) {
    response.status(404).json({error:{message:"Project, environment, or flag no longer exists."}});
    return;
  }
  if (failure?.code === "23503" || failure?.code === "23001") {
    response.status(409).json({error:{message:"Record is referenced by retained records."}});
    return;
  }
  const status = failure?.status ?? failure?.statusCode;
  if (typeof status === "number" && status >= 400 && status <= 499 && STATUS_CODES[status]) {
    response.status(status).json({error:{message:STATUS_CODES[status]}});
    return;
  }
  console.error(error);
  response.status(500).json({error:{message:"Internal Server Error"}});
};
