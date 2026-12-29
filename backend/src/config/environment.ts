const host = process.env.HOST?.trim() || "127.0.0.1";
const portSetting = process.env.PORT ?? "3000";
const port = Number(portSetting);

if (!/^\d+$/.test(portSetting) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5432/flagpilot";

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
const cacheTtlSeconds = Number(process.env.CACHE_TTL_SECONDS ?? "30");
if (!Number.isInteger(cacheTtlSeconds) || cacheTtlSeconds < 1 || cacheTtlSeconds > 86400) {
  throw new Error("CACHE_TTL_SECONDS must be an integer between 1 and 86400.");
}
export const environment = { host, port, databaseUrl, redisUrl, cacheTtlSeconds };
