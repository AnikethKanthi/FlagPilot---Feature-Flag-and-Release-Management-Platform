import { Router } from "express";
import * as controller from "../controllers/project.controller.js";

export const projectRouter = Router();
projectRouter.post("/",controller.create);
projectRouter.get("/",controller.list);
projectRouter.patch("/:id",controller.update);
projectRouter.delete("/:id",controller.remove);
