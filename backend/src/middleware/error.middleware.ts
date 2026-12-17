import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const httpError = error as { status?: unknown; statusCode?: unknown } | null;
  const status = httpError?.status ?? httpError?.statusCode;

  if (typeof status === "number" && status >= 400 && status <= 499) {
    const message = STATUS_CODES[status];
    if (message) {
      response.status(status).json({ error: { message } });
      return;
    }
  }

  console.error(error);
  response.status(500).json({ error: { message: "Internal Server Error" } });
};
