import { Router } from "express";
import { evaluate } from "../services/evaluation.service.js";

export const evaluationRouter = Router();
evaluationRouter.post("/", async (request, response) => {
  const result = await evaluate(request.body);
  response.status(result.reason === "INVALID_INPUT" ? 400 : 200).json({ data: result });
});
