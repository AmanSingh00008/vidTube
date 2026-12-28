import { test } from "node:test";
import assert from "node:assert/strict";
import { readinessProbe } from "../src/utils/probe.js";
test("readiness dynamically reports connection and cache policy", () => {
  let connected = false;
  const responses = [];
  const retryHeaders = [];
  const handler = readinessProbe(() => connected);
  const res = {
    set(name, value) { if (name === "Retry-After") retryHeaders.push(value); else if (name === "Cache-Control") assert.equal(value, "no-store"); else assert.ok(["Content-Type", "Content-Length"].includes(name)); return this; },
    status(code) { this.code = code; return this; },
    end(body) { responses.push({ code: this.code, ...JSON.parse(body) }); return this; },
  };
  handler({}, res);
  connected = true;
  handler({}, res);
  assert.deepEqual(retryHeaders, ["5"]);
  assert.deepEqual(responses, [
    { code: 503, statusCode: 503, data: "NOT_READY", message: "Database not connected", success: false },
    { code: 200, statusCode: 200, data: "READY", message: "Database connected", success: true },
  ]);
});

test("draining readiness returns 503 without probing the database", () => {
  let checks = 0;
  const handler = readinessProbe(() => { checks++; return true; });
  const headers = {};
  const res = {
    set(name, value) { headers[name] = value; return this; },
    status(code) { this.code = code; return this; },
    end(body) { this.body = JSON.parse(body); return this; },
  };
  handler({ app: { locals: { draining: true } } }, res);
  assert.equal(res.code, 503);
  assert.equal(res.body.message, "Application draining");
  assert.equal(res.body.data, "NOT_READY");
  assert.equal(headers["Retry-After"], "5");
  assert.equal(headers["Cache-Control"], "no-store");
  assert.equal(checks, 0);
});
