import assert from "node:assert/strict";
import { test } from "node:test";
import { EventEmitter } from "node:events";
import { createResponseTiming } from "../src/middlewares/responseTiming.js";

function fixture() {
  let time = 0;
  const logs = [];
  const res = new EventEmitter();
  res.statusCode = 201;
  const middleware = createResponseTiming({ now: () => time, log: x => logs.push(JSON.parse(x)) });
  middleware({ requestId: "test-id", url: "/?token=secret" }, res, () => {});
  return { logs, res, tick: ms => { time += ms; } };
}

test("fast completed requests do not generate timing noise", () => {
  const { logs, res, tick } = fixture();
  tick(25); res.emit("finish"); res.emit("close");
  assert.deepEqual(logs, []);
});
test("slow requests are logged once with only permitted fields", () => {
  const { logs, res, tick } = fixture();
  tick(1200); res.emit("finish"); res.emit("close");
  assert.deepEqual(logs, [{ event: "request_slow", requestId: "test-id", durationMs: 1200, status: 201 }]);
});
test("premature closure logs a distinct event even for fast requests", () => {
  const { logs, res } = fixture();
  res.emit("close"); res.emit("finish");
  assert.deepEqual(logs, [{ event: "request_aborted", requestId: "test-id", durationMs: 0 }]);
});

test("a broken diagnostic sink cannot crash a finished response", () => {
  const res = new EventEmitter();
  res.statusCode = 200;
  createResponseTiming({ now: (() => { let t = 0; return () => (t += 2000); })(), log: () => { throw new Error("sink failure"); } })({ requestId: "id" }, res, () => {});
  assert.doesNotThrow(() => res.emit("finish"));
  assert.equal(res.listenerCount("close"), 0);
  assert.equal(res.listenerCount("finish"), 0);
});


test("a rejected asynchronous diagnostic write does not leak a rejection or duplicate logs", async () => {
  let count = 0;
  const res = new EventEmitter();
  res.statusCode = 200;
  let time = 0;
  createResponseTiming({ now: () => time, log: async () => {
    count += 1;
    throw new Error("remote sink unavailable");
  } })({ requestId: "async" }, res, () => {});
  time = 2000;
  res.emit("finish");
  res.emit("close");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(count, 1);
  assert.equal(res.listenerCount("close"), 0);
  assert.equal(res.listenerCount("finish"), 0);
});
