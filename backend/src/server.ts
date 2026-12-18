import { createServer } from "node:http";
import { app } from "./app.js";
import { environment } from "./config/environment.js";
import { pool, verifyDatabase } from "./config/database.js";

const { host, port } = environment;
const server = createServer(app);

server.on("error", (error) => {
  console.error("FlagPilot server error:", error.message);
  process.exitCode = 1;
});

try {
  await verifyDatabase();
  server.listen(port, host, () => {
    console.info(`FlagPilot API listening on ${host}:${port}`);
  });
} catch (error) {
  console.error("PostgreSQL startup connection failed:", error instanceof Error ? error.message : error);
  await pool.end();
  process.exitCode = 1;
}
