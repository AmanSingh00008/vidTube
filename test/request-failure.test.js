import { test } from "node:test";
import assert from "node:assert/strict";
import { logRequestFailure, closeFailedResponse } from "../src/utils/requestFailure.js";
test("failure diagnostics contain only correlation ID and event name", () => {
  let entry;
  logRequestFailure("test-id", line => { entry = JSON.parse(line); });
  assert.deepEqual(entry, { event: "request_failed", requestId: "test-id" });
});
test("a failed log sink does not interrupt the response path", () => {
  assert.doesNotThrow(() => logRequestFailure("test-id", () => { throw new Error("sink unavailable"); }));
});

import { createServer, get } from "node:http";
import { once } from "node:events";

test("late failures close an incomplete response without attempting JSON or logging the error", async (t) => {
  const events = [];
  let fail;
  const server = createServer((req, res) => {
    req.requestId = "partial-response";
    res.writeHead(200, { "Content-Type": "text/plain", "Content-Length": 100 });
    res.write("partial");
    fail = () => closeFailedResponse(req, res, line => events.push(JSON.parse(line)));
  });
  server.listen(0, "127.0.0.1");
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  await once(server, "listening");
  const request = get({ host: "127.0.0.1", port: server.address().port });
  const [response] = await once(request, "response");
  const aborted = new Promise((resolve, reject) => {
    response.on("error", error => error.code === "ECONNRESET" ? resolve() : reject(error));
    response.once("end", () => reject(new Error("partial response must not finish normally")));
  });
  response.resume();
  fail();
  await aborted;
  assert.equal(response.complete, false);
  assert.deepEqual(events, [{ event: "request_failed", requestId: "partial-response" }]);
});

test("late diagnostics leave completed or already-destroyed responses alone", () => {
  const req = { requestId: "id" };
  for (const response of [
    { writableFinished: true, destroyed: false },
    { writableFinished: false, destroyed: true },
  ]) {
    response.destroy = () => assert.fail("must not destroy");
    closeFailedResponse(req, response, () => {});
  }
  let closed = false;
  closeFailedResponse(req, { destroy: () => { closed = true; } }, () => { throw new Error("sink unavailable"); });
  assert.equal(closed, true);
});


test("rejected async log writes cannot delay closing a failed response", async () => {
  let closed = false;
  let logged;
  const result = closeFailedResponse({ requestId: "async" }, { destroy() { closed = true; } }, async line => {
    logged = JSON.parse(line);
    throw new Error("remote sink unavailable");
  });
  assert.equal(result, undefined);
  assert.equal(closed, true);
  assert.deepEqual(logged, { event: "request_failed", requestId: "async" });
  // Give Node an event-loop turn to surface any unhandled rejection.
  await new Promise(resolve => setImmediate(resolve));
});
