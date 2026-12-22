import { Router } from "express";
import * as controller from "../controllers/flag.controller.js";

export const flagRouter = Router({ mergeParams: true });
flagRouter.post("/", controller.create);
flagRouter.get("/", controller.list);
flagRouter.get("/:id", controller.get);
flagRouter.patch("/:id", controller.update);
flagRouter.delete("/:id", controller.remove);
