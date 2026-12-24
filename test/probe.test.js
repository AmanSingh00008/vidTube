import { test } from "node:test";
import assert from "node:assert/strict";
import { readinessProbe } from "../src/utils/probe.js";
test("readiness dynamically reports connection and cache policy", () => {
  let connected = false;
  const responses = [];
  const retryHeaders = [];
  const handler = readinessProbe(() => connected);
  const res = {
    set(name, value) { if (name === "Retry-After") retryHeaders.push(value); else { assert.equal(name, "Cache-Control"); assert.equal(value, "no-store"); } return this; },
    status(code) { this.code = code; return this; },
    json(body) { responses.push({ code: this.code, ...body }); return this; },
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
