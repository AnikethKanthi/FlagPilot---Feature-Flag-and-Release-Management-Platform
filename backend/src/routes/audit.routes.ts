import { Router } from "express";
import * as controller from "../controllers/audit.controller.js";

export const auditRouter = Router({ mergeParams: true });
auditRouter.get("/", controller.list);
auditRouter.post("/:auditId/rollback", controller.rollback);
