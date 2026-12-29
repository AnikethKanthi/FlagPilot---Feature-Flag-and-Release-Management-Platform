import { pool } from "../config/database.js";
import { redis, connectRedis } from "../config/redis.js";
import { environment } from "../config/environment.js";

export interface CacheStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttl: number): Promise<void>;
}

const storage: CacheStorage = {
  async get(key) {
    await connectRedis();
    return redis.get(key);
  },
  async set(key, value, ttl) {
    await connectRedis();
    await redis.set(key, value, "EX", ttl);
  },
};

export class ConfigurationCache {
  constructor(private readonly storage: CacheStorage, private readonly ttl: number) {}

  async read<T>(key: string, load: () => Promise<T | undefined>): Promise<T | undefined> {
    try {
      const cached = await this.storage.get(key);
      if (cached !== null) return JSON.parse(cached) as T;
    } catch {
      // An unavailable cache or malformed entry falls back to PostgreSQL.
    }
    const value = await load();
    if (value !== undefined) {
      try {
        await this.storage.set(key, JSON.stringify(value), this.ttl);
      } catch {
        // A cache write failure must not discard a successful database read.
      }
    }
    return value;
  }
}

const cache = new ConfigurationCache(storage, environment.cacheTtlSeconds);

export async function cachedConfiguration<T>(
  projectId: string, identity: string[], load: () => Promise<T | undefined>,
): Promise<T | undefined> {
  const result = await pool.query(
    "SELECT configuration_revision FROM projects WHERE id = $1",
    [projectId],
  );
  if (!result.rowCount) return undefined;
  // Transactional revisions invalidate old keys, including writes racing a read.
  const key = JSON.stringify([
    "flagpilot:configuration:v1", projectId.toLowerCase(),
    result.rows[0].configuration_revision, ...identity,
  ]);
  return cache.read(key, load);
}
