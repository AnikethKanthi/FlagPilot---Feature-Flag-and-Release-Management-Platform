import { Redis } from "ioredis";
import { environment } from "./environment.js";

export const redis = new Redis(environment.redisUrl, {
  lazyConnect: true,
  connectTimeout: 300,
  commandTimeout: 500,
  maxRetriesPerRequest: 0,
  retryStrategy: () => null,
});
redis.on("error", () => {
  // Cache failures are handled by PostgreSQL fallback in the cache service.
});

let connecting: Promise<unknown> | undefined;
export async function connectRedis(): Promise<void> {
  if (redis.status === "ready") return;
  if (!connecting) {
    connecting = redis.connect().finally(() => { connecting = undefined; });
  }
  await connecting;
}
