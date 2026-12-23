import { test } from "node:test";
import assert from "node:assert/strict";
import { requireProbeMethod } from "../src/middlewares/probeMethod.js";
test("probe middleware allows GET and HEAD", () => {
  for (const method of ["GET", "HEAD"]) {
    let nextCalls = 0;
    requireProbeMethod({ method }, {}, err => { assert.equal(err, undefined); nextCalls++; });
    assert.equal(nextCalls, 1);
  }
});
test("unsupported probe methods advertise Allow and do not reach handlers", () => {
  const headers = {};
  const res = { set: (key, value) => { headers[key] = value; return res; } };
  requireProbeMethod({ method: "POST" }, res, err => {
    assert.equal(err.statusCode, 405);
    assert.equal(err.message, "Method not allowed");
  });
  assert.deepEqual(headers, { Allow: "GET, HEAD", "Cache-Control": "no-store" });
});
