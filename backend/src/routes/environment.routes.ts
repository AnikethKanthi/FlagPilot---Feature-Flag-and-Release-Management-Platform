import { Router } from "express";
import * as controller from "../controllers/environment.controller.js";

export const environmentRouter = Router({ mergeParams: true });
environmentRouter.post("/", controller.create);
environmentRouter.get("/", controller.list);
environmentRouter.get("/:environmentId", controller.get);
environmentRouter.get("/:environmentId/flags/:flagId", controller.getConfiguration);
environmentRouter.patch("/:environmentId/flags/:flagId", controller.updateConfiguration);
