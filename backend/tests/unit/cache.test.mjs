import assert from "node:assert/strict";
import test from "node:test";
import { ConfigurationCache } from "../../dist/services/cache.service.js";

function fixture() {
  let now = 0;
  let loads = 0;
  const entries = new Map();
  const storage = {
    async get(key) {
      const item = entries.get(key);
      return item && item.expires > now ? item.value : null;
    },
    async set(key, value, ttl) { entries.set(key, { value, expires: now + ttl }); },
  };
  return {
    cache: new ConfigurationCache(storage, 30), storage, entries,
    load: async () => ({ enabled: true, version: ++loads }),
    loads: () => loads, advance: seconds => { now += seconds; },
  };
}

test("cache miss loads database, hit skips loader, expiration reloads", async () => {
  const f = fixture();
  assert.deepEqual(await f.cache.read("key", f.load), { enabled: true, version: 1 });
  assert.deepEqual(await f.cache.read("key", f.load), { enabled: true, version: 1 });
  assert.equal(f.loads(), 1);
  f.advance(30);
  assert.equal((await f.cache.read("key", f.load)).version, 2);
});

test("revision changes invalidate cached configurations", async () => {
  const f = fixture();
  await f.cache.read("project:revision1:environment:flag", f.load);
  assert.equal((await f.cache.read("project:revision2:environment:flag", f.load)).version, 2);
});

test("Redis read and write outages preserve database results", async () => {
  const cache = new ConfigurationCache({
    async get() { throw Error("Redis unavailable"); },
    async set() { throw Error("Redis unavailable"); },
  }, 30);
  assert.deepEqual(await cache.read("key", async () => ({ enabled: false })), { enabled: false });
});

test("malformed entries reload and missing values are not cached", async () => {
  const f = fixture();
  f.entries.set("bad", { value: "{", expires: 30 });
  assert.equal((await f.cache.read("bad", f.load)).version, 1);
  await f.cache.read("missing", async () => undefined);
  assert.equal(f.entries.has("missing"), false);
});

test("database failures propagate through cache outages", async () => {
  const f = fixture();
  await assert.rejects(f.cache.read("missing", async () => { throw Error("database failed"); }), /database failed/);
});
