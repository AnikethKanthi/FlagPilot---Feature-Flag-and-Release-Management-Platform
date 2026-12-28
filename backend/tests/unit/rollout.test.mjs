import assert from "node:assert/strict";
import test from "node:test";
import { includedInRollout, isRolloutPercentage, userBucket } from "../../dist/services/rollout.service.js";
import { evaluate } from "../../dist/services/evaluation.service.js";
import { updateConfiguration } from "../../dist/services/environment.service.js";

const input = {
  project_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  environment_id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  flag_key: "synthetic-rollout", user_id: "synthetic-1",
};
const users = Array.from({ length: 1000 }, (_, index) => ({ ...input, user_id: "synthetic-" + index }));

test("all integer percentages from 0 through 100 are accepted", () => {
  for (let percentage = 0; percentage <= 100; percentage++) assert.ok(isRolloutPercentage(percentage));
});

test("invalid percentages are rejected by rollout and configuration updates", async () => {
  for (const value of [-1, 101, 0.5, NaN, Infinity, "50", null, undefined, true]) {
    assert.equal(isRolloutPercentage(value), false);
    assert.throws(() => includedInRollout(input, value), RangeError);
    await assert.rejects(
      updateConfiguration(input.project_id, input.environment_id, input.project_id, { rollout_percentage: value }),
      error => error.status === 400,
    );
  }
});

test("synthetic users repeat their buckets and respect endpoint boundaries", () => {
  for (const user of users) {
    const bucket = userBucket(user);
    assert.ok(Number.isInteger(bucket) && bucket >= 0 && bucket < 100);
    assert.equal(userBucket({ ...user }), bucket);
    assert.equal(includedInRollout(user, 0), false);
    assert.equal(includedInRollout(user, 100), true);
    assert.equal(includedInRollout(user, bucket), false);
    assert.equal(includedInRollout(user, bucket + 1), true);
  }
});

test("increasing rollout percentages retains previously included users", () => {
  for (const user of users) {
    let included = false;
    for (const percentage of [0, 1, 10, 25, 50, 75, 99, 100]) {
      const current = includedInRollout(user, percentage);
      if (included) assert.ok(current);
      included = current;
    }
  }
  const count = users.filter(user => includedInRollout(user, 50)).length;
  assert.ok(count > 400 && count < 600);
});

test("UUID letter case preserves user assignment", () => {
  assert.equal(userBucket(input), userBucket({
    ...input, project_id: input.project_id.toUpperCase(), environment_id: input.environment_id.toUpperCase(),
  }));
});

test("disabled environment overrides even a full rollout", async () => {
  for (const user of users.slice(0, 20)) {
    assert.deepEqual(await evaluate(user, async () => ({
      configuration_id: "configured", default_state: true, enabled: false,
      rollout_percentage: 100, targeting_rules: [],
    })), { enabled: false, reason: "ENVIRONMENT_DISABLED" });
  }
});
