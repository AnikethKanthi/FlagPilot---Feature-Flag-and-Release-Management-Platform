import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler } from "express";
import { ProjectError } from "../services/project.service.js";

export const errorHandler: ErrorRequestHandler = (error: unknown,_request,response,next) => {
  if (response.headersSent) { next(error); return; }
  if (error instanceof ProjectError) {
    response.status(error.status).json({error:{message:error.message}});
    return;
  }
  const failure = error as {code?:string;status?:unknown;statusCode?:unknown} | null;
  if (failure?.code === "23505") {
    response.status(409).json({error:{message:"A project with this name or key already exists."}});
    return;
  }
  if (failure?.code === "23503" || failure?.code === "23001") {
    response.status(409).json({error:{message:"Project is referenced by retained records."}});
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
