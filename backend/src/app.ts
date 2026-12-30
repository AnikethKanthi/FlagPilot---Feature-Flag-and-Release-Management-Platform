import express from "express";
import { errorHandler } from "./middleware/error.middleware.js";

import { projectRouter } from "./routes/project.routes.js";
import { flagRouter } from "./routes/flag.routes.js";
import { environmentRouter } from "./routes/environment.routes.js";
import { evaluationRouter } from "./routes/evaluation.routes.js";
import { auditRouter } from "./routes/audit.routes.js";
export const app = express();

app.disable("x-powered-by");
app.use(express.json());
app.use("/api/evaluate", evaluationRouter);
app.use("/api/projects", projectRouter);
app.use("/api/projects/:projectId/audit", auditRouter);
app.use("/api/projects/:projectId/environments", environmentRouter);
app.use("/api/projects/:projectId/flags", flagRouter);

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use((_request, _response, next) => {
  next({ status: 404 });
});

app.use(errorHandler);
