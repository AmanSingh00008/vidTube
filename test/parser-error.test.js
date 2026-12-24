import { test } from "node:test";
import assert from "node:assert/strict";
import { parserError } from "../src/utils/parserError.js";
test("parser error mapping covers JSON, compression, size and interrupted requests", () => {
  for (const [type, code] of [
    ["entity.parse.failed", 400], ["entity.too.large", 413],
    ["encoding.unsupported", 415], ["charset.unsupported", 415],
    ["request.aborted", 400], ["request.size.invalid", 400],
    ["parameters.too.many", 413],
  ]) assert.equal(parserError({ type }).statusCode, code);
});
test("invalid compressed request gets redacted 400 message", () => {
  assert.deepEqual(parserError({ status: 400, expose: true, message: "parser internals" }), {
    statusCode: 400, message: "Request body could not be processed",
  });
});
test("unknown and server failures are left for the generic error handler", () => {
  for (const error of [null, { type: "toString" }, { status: 500 }, { status: 400, expose: false }]) {
    assert.equal(parserError(error), null);
  }
});

test("nested form depth failures have a clear redacted response", () => {
  assert.deepEqual(parserError({ type: "querystring.parse.rangeError", status: 400, expose: true, message: "private form internals" }), {
    statusCode: 400, message: "Request parameters are nested too deeply",
  });
});
