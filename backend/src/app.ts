import express from "express";
import { errorHandler } from "./middleware/error.middleware.js";

export const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use((_request, _response, next) => {
  next({ status: 404 });
});

app.use(errorHandler);
