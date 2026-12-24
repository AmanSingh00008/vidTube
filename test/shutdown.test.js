import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { EventEmitter, once } from "node:events";
import { installShutdown } from "../src/utils/shutdown.js";
test("shutdown stops a real HTTP listener and is idempotent", async () => {
  const server = http.createServer((_req,res) => res.end("ok")).listen(0, "127.0.0.1");
  await once(server, "listening");
  let calls = 0;
  const signals = new EventEmitter();
  const close = installShutdown(server, async () => { calls++; assert.equal(server.listening, false); }, { signals });
  const first = close();
  assert.equal(close(), first);
  await first;
  assert.equal(calls, 1);
  assert.equal(signals.listenerCount("SIGINT"), 0);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
});
test("shutdown reports a disconnect failure instead of hiding it", async () => {
  const failures = [];
  const server = { close: cb => cb() };
  const close = installShutdown(server, async () => { throw new Error("disconnect failed"); }, {
    signals: new EventEmitter(), onFailure: error => failures.push(error.message),
  });
  await close();
  assert.deepEqual(failures, ["disconnect failed"]);
});

test("shutdown of an already closed HTTP server still disconnects without a false failure", async () => {
  const server = http.createServer();
  const failures = [];
  let calls = 0;
  const signals = new EventEmitter();
  const close = installShutdown(server, async () => { calls++; }, { signals, onFailure: error => failures.push(error.code) });
  await close();
  assert.equal(calls, 1);
  assert.deepEqual(failures, []);
  assert.equal(signals.listenerCount("SIGINT"), 0);
});

test("shutdown closes idle connections only after listener close begins", async () => {
  const events = [];
  let finish;
  const server = { close(cb) { events.push("close"); finish = cb; }, closeIdleConnections() { events.push("idle"); } };
  const shutdown = installShutdown(server, async () => { events.push("disconnect"); }, { signals: new EventEmitter() });
  const pending = shutdown();
  assert.deepEqual(events, ["close", "idle"]);
  finish();
  await pending;
  assert.deepEqual(events, ["close", "idle", "disconnect"]);
});
