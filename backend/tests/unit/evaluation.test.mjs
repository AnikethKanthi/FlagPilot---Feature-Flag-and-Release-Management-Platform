import assert from "node:assert/strict";
import test from "node:test";
import { evaluate } from "../../dist/services/evaluation.service.js";

const input = {
  project_id: "11111111-1111-1111-1111-111111111111",
  environment_id: "22222222-2222-2222-2222-222222222222",
  flag_key: "checkout",
  user_id: "user-1",
};
const record = {
  default_state: true, configuration_id: "configured",
  enabled: true, rollout_percentage: 100, targeting_rules: [],
};

test("invalid identifiers and missing users fail closed without querying", async () => {
  for (const body of [null, {}, { ...input, user_id: " " }, { ...input, project_id: "invalid" }]) {
    assert.deepEqual(await evaluate(body, async () => { throw Error("Must not query"); }),
      { enabled: false, reason: "INVALID_INPUT" });
  }
});

test("missing or foreign-project resources fail closed", async () => {
  assert.deepEqual(await evaluate(input, async () => undefined),
    { enabled: false, reason: "RESOURCE_NOT_FOUND" });
});

test("unconfigured flags use their explicit default", async () => {
  for (const default_state of [true, false]) {
    assert.deepEqual(await evaluate(input, async () => ({ ...record, default_state, configuration_id: null })),
      { enabled: default_state, reason: "FLAG_DEFAULT" });
  }
});

test("environment overrides take precedence over the flag default", async () => {
  assert.deepEqual(await evaluate(input, async () => ({ ...record, enabled: false })),
    { enabled: false, reason: "ENVIRONMENT_DISABLED" });
});

test("rollout boundaries include all or no users", async () => {
  assert.equal((await evaluate(input, async () => record)).enabled, true);
  assert.deepEqual(await evaluate(input, async () => ({ ...record, rollout_percentage: 0 })),
    { enabled: false, reason: "ROLLOUT_EXCLUDED" });
});

test("partial rollouts are stable and assign users to both states", async () => {
  const lookup = async () => ({ ...record, rollout_percentage: 50 });
  const first = await evaluate(input, lookup);
  assert.deepEqual(await evaluate(input, lookup), first);
  const results = await Promise.all(Array.from({ length: 100 }, (_, index) =>
    evaluate({ ...input, user_id: "user-" + index }, lookup)));
  assert.ok(results.some(result => result.enabled));
  assert.ok(results.some(result => !result.enabled));
});

test("unsupported targeting and invalid percentages fail closed", async () => {
  assert.equal((await evaluate(input, async () => ({ ...record, targeting_rules: [{}] }))).reason, "UNSUPPORTED_TARGETING_RULES");
  assert.equal((await evaluate(input, async () => ({ ...record, rollout_percentage: 101 }))).reason, "INVALID_CONFIGURATION");
});

test("database errors return a disabled result", async (context) => {
  context.mock.method(console, "error", () => {});
  assert.deepEqual(await evaluate(input, async () => { throw Error("Database unavailable"); }),
    { enabled: false, reason: "EVALUATION_ERROR" });
});
