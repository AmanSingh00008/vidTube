import { test } from "node:test";
import assert from "node:assert/strict";
import { requestId } from "../src/middlewares/requestId.js";
test("each request receives a unique server-generated ID despite client headers", () => {
  function generate() {
    const req = { headers: { "x-request-id": "untrusted" } };
    let header, nextCalls = 0;
    requestId(req, { setHeader(name, value) { assert.equal(name, "X-Request-Id"); header = value; } }, () => nextCalls++);
    assert.match(header, /^[0-9a-f-]{36}$/);
    assert.equal(header, req.requestId);
    assert.equal(nextCalls, 1);
    return header;
  }
  assert.notEqual(generate(), generate());
});
