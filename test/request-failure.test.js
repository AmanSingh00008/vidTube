import { test } from "node:test";
import assert from "node:assert/strict";
import { logRequestFailure } from "../src/utils/requestFailure.js";
test("failure diagnostics contain only correlation ID and event name", () => {
  let entry;
  logRequestFailure("test-id", line => { entry = JSON.parse(line); });
  assert.deepEqual(entry, { event: "request_failed", requestId: "test-id" });
});
test("a failed log sink does not interrupt the response path", () => {
  assert.doesNotThrow(() => logRequestFailure("test-id", () => { throw new Error("sink unavailable"); }));
});
