import type { Request } from "express";
import { EnvironmentError } from "../services/environment.service.js";

export function localOperator(request: Request): string {
  const actor = request.get("X-Operator-Id") ?? process.env.LOCAL_OPERATOR_ID ?? "local-operator";
  if (!actor.trim() || actor.length > 200 || /[\r\n]/.test(actor)) {
    throw new EnvironmentError(400, "Operator identifier must contain 1 through 200 characters.");
  }
  return actor.trim();
}
