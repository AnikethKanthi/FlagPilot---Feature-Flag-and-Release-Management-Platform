import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../../dist/app.js";
import { pool } from "../../dist/config/database.js";
import { redis } from "../../dist/config/redis.js";
import { auditedTransaction } from "../../dist/repositories/audit.repository.js";
import { persistConfiguration } from "../../dist/repositories/environment.repository.js";
import { cachedConfiguration } from "../../dist/services/cache.service.js";
import { once } from "node:events";

test("audits and rollback are atomic and preserve cache revision consistency", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const projectIds = [];
  const base = "http://127.0.0.1:" + server.address().port + "/api/projects";
  async function request(path, method = "GET", body, actor = "synthetic-operator") {
    const response = await fetch(base + path, {
      method, headers: { "content-type": "application/json", "X-Operator-Id": actor },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    const stamp = Date.now();
    for (let i = 0; i < 2; i++) {
      const project = (await request("", "POST", { name: "Audit test " + stamp + i, key: "audit-test-" + stamp + i })).body.data;
      projectIds.push(project.id);
    }
    const [project, foreignProject] = projectIds;
    const environment = (await request("/" + project + "/environments", "POST", { key: "development" })).body.data.id;
    const flag = (await request("/" + project + "/flags", "POST", { name: "Audit flag", key: "audit-flag" })).body.data.id;
    const path = "/" + project + "/environments/" + environment + "/flags/" + flag;
    assert.equal((await request(path, "PATCH", { enabled: true, rollout_percentage: 100 })).status, 200);
    let history = (await request("/" + project + "/audit")).body.data;
    const first = history[0];
    assert.equal(first.actor, "synthetic-operator");
    assert.equal(first.action, "configuration.created");
    assert.equal(first.before_state, null);
    assert.equal(first.after_state.enabled, true);
    assert.ok(Number.isFinite(Date.parse(first.created_at)));

    const load = async () => (await pool.query("SELECT enabled FROM flag_configurations WHERE project_id=$1", [project])).rows[0];
    assert.equal((await cachedConfiguration(project, ["audit-test"], load)).enabled, true);
    await request(path, "PATCH", { enabled: false, rollout_percentage: 25 }, "second-operator");
    history = (await request("/" + project + "/audit")).body.data;
    const second = history.find(entry => entry.action === "configuration.updated");
    assert.equal(second.before_state.enabled, true);
    assert.equal(second.after_state.enabled, false);
    assert.equal(second.actor, "second-operator");

    assert.equal((await cachedConfiguration(project, ["audit-test"], load)).enabled, false);
    const rolled = await request("/" + project + "/audit/" + first.id + "/rollback", "POST", {}, "rollback-operator");
    assert.equal(rolled.status, 200);
    assert.equal(rolled.body.data.enabled, true);
    assert.equal(rolled.body.data.rollout_percentage, 100);
    assert.equal(rolled.body.data.version, 3);
    history = (await request("/" + project + "/audit")).body.data;
    const rollback = history.find(entry => entry.action === "configuration.rollback");
    assert.equal(rollback.source_audit_id, first.id);
    assert.equal(rollback.actor, "rollback-operator");
    assert.equal(rollback.before_state.enabled, false);
    assert.equal(rollback.after_state.enabled, true);
    assert.equal((await cachedConfiguration(project, ["audit-test"], load)).enabled, true);
    assert.equal((await request("/" + foreignProject + "/audit/" + first.id + "/rollback", "POST", {})).status, 404);
    assert.equal((await request("/" + project + "/audit/invalid/rollback", "POST", {})).status, 400);
    assert.equal((await request(path, "PATCH", { enabled: false }, " ")).status, 400);

    const beforeRevision = (await pool.query("SELECT configuration_revision FROM projects WHERE id=$1", [project])).rows[0].configuration_revision;
    await assert.rejects(auditedTransaction("failure-test", undefined, async client => {
      await persistConfiguration(client, project, environment, flag, { enabled: false });
      throw Error("forced transaction failure");
    }), /forced transaction failure/);
    assert.equal((await request(path)).body.data.enabled, true);
    assert.equal((await request("/" + project + "/audit")).body.data.length, 3);
    assert.equal((await pool.query("SELECT configuration_revision FROM projects WHERE id=$1", [project])).rows[0].configuration_revision, beforeRevision);

    await Promise.all([
      request(path, "PATCH", { rollout_percentage: 40 }, "concurrent-one"),
      request(path, "PATCH", { enabled: false }, "concurrent-two"),
    ]);
    const current = (await request(path)).body.data;
    assert.equal(current.rollout_percentage, 40);
    assert.equal(current.enabled, false);
    assert.equal(current.version, 5);
    assert.equal((await request("/" + project + "/audit")).body.data.length, 5);
  } finally {
    for (const id of projectIds) {
      await pool.query("UPDATE audit_history SET source_audit_id=NULL WHERE project_id=$1", [id]);
      await pool.query("DELETE FROM audit_history WHERE project_id=$1", [id]);
      await pool.query("DELETE FROM projects WHERE id=$1", [id]);
    }
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    redis.disconnect();
    await pool.end();
  }
});
