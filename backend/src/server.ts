import { createServer } from "node:http";
import { app } from "./app.js";
import { environment } from "./config/environment.js";

const { host, port } = environment;
const server = createServer(app);

server.on("error", (error) => {
  console.error("FlagPilot server error:", error.message);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.info(`FlagPilot API listening on ${host}:${port}`);
});
