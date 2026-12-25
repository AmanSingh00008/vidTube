import assert from "node:assert/strict";
import { test } from "node:test";
import { asyncHandler } from "../src/utils/asyncHandler.js";
test("sync throws and async rejections are forwarded exactly once", async () => {
  const failure = new Error("failed");
  for (const handler of [() => { throw failure; }, async () => { throw failure; }]) {
    const received = [];
    await asyncHandler(handler)({}, {}, error => received.push(error));
    assert.deepEqual(received, [failure]);
  }
});
test("the wrapper preserves requests, responses and returned results", async () => {
  const req = {}, res = {};
  const result = await asyncHandler(async (r, s, n) => {
    assert.equal(r, req);
    assert.equal(s, res);
    assert.equal(typeof n, "function");
    return "done";
  })(req, res, () => assert.fail("next not expected"));
  assert.equal(result, "done");
});

test("rejected primitives never become successful Express routing signals", async () => {
  for (const rejected of [undefined, null, false, 0, "", "route", "router", "private failure", 42]) {
    const received = [];
    await asyncHandler(() => Promise.reject(rejected))({}, {}, error => received.push(error));
    assert.equal(received.length, 1);
    assert.ok(received[0] instanceof Error);
    assert.equal(received[0].message, "Request handler failed");
  }
});
test("status-bearing object rejections remain available to error handling middleware", async () => {
  const error = { statusCode: 422 };
  await asyncHandler(async () => { throw error; })({}, {}, received => assert.equal(received, error));
});
