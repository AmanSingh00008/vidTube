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


test("idle cleanup failure does not disconnect before active requests drain", async () => {
  let finish;
  const failures = [];
  let disconnected = false;
  const signals = new EventEmitter();
  const server = {
    close(callback) { finish = callback; },
    closeIdleConnections() { throw new Error("idle cleanup failed"); },
  };
  const shutdown = installShutdown(server, async () => { disconnected = true; }, {
    signals, onFailure: error => failures.push(error.message),
  });
  const pending = shutdown();
  await Promise.resolve();
  assert.equal(disconnected, false);
  assert.deepEqual(failures, ["idle cleanup failed"]);
  finish();
  await pending;
  assert.equal(disconnected, true);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
});
test("diagnostic failure cannot prevent cleanup or reject a signal handler", async t => {
  const previousExit = process.exitCode;
  t.after(() => { process.exitCode = previousExit; });
  const signals = new EventEmitter();
  let disconnects = 0;
  const shutdown = installShutdown({ close(cb) { cb(new Error("close failed")); } }, async () => {
    disconnects++;
    throw new Error("disconnect failed");
  }, { signals, onFailure() { throw new Error("diagnostic unavailable"); } });
  await shutdown();
  assert.equal(disconnects, 1);
  assert.equal(process.exitCode, 1);
  assert.equal(signals.listenerCount("SIGINT"), 0);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
});


test("grace expiry terminates an unfinished HTTP response before disconnecting", async t => {
  const received = new EventEmitter();
  const server = http.createServer((_req, _res) => received.emit("request")).listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); server.close(); });
  await once(server, "listening");
  const ready = once(received, "request");
  const request = http.get(`http://127.0.0.1:${server.address().port}`);
  const rejected = new Promise(resolve => request.once("close", resolve));
  request.on("error", () => {});
  await ready;
  let disconnected = false;
  const shutdown = installShutdown(server, async () => { disconnected = true; }, {
    signals: new EventEmitter(), timeoutMs: 30,
  });
  // Keep this test from hanging if a regression prevents the grace timeout.
  let watchdogFired = false;
  const deadline = setTimeout(() => {
    watchdogFired = true;
    server.closeAllConnections();
  }, 1000);
  t.after(() => clearTimeout(deadline));
  await shutdown();
  await rejected;
  clearTimeout(deadline);
  assert.equal(watchdogFired, false);
  assert.equal(disconnected, true);
  assert.equal(server.listening, false);
});

test("shutdown signals drain before stopping acceptance and only once", async () => {
  const signals = new EventEmitter();
  const events = [];
  let finish;
  const server = {
    close(cb) { events.push("close"); finish = cb; },
    closeIdleConnections() { events.push("idle"); },
  };
  const shutdown = installShutdown(server, async () => { events.push("disconnect"); }, {
    signals, onDrain: () => events.push("drain"),
  });
  const pending = shutdown();
  assert.equal(shutdown(), pending);
  signals.emit("SIGTERM");
  assert.deepEqual(events, ["drain", "close", "idle"]);
  finish();
  await pending;
  assert.deepEqual(events, ["drain", "close", "idle", "disconnect"]);
});

test("failure to signal drain does not skip shutdown cleanup", async () => {
  const events = [];
  const server = { close(cb) { events.push("close"); cb(); } };
  const shutdown = installShutdown(server, async () => { events.push("disconnect"); }, {
    signals: new EventEmitter(),
    onDrain() { throw new Error("drain signal failed"); },
    onFailure(error) { events.push(error.message); },
  });
  await shutdown();
  assert.deepEqual(events, ["drain signal failed", "close", "disconnect"]);
});

test("a reentrant shutdown from the drain hook shares the original operation", async () => {
  const signals = new EventEmitter();
  let drains = 0;
  let nested;
  let closes = 0;
  let disconnects = 0;
  const server = { close(callback) { closes++; callback(); } };
  const shutdown = installShutdown(server, async () => { disconnects++; }, {
    signals,
    onDrain() {
      drains++;
      // A hook can trigger another shutdown call while reporting drain.
      if (drains === 1) nested = shutdown();
    },
  });
  const pending = shutdown();
  await Promise.all([pending, nested]);
  assert.equal(nested, pending);
  assert.equal(drains, 1);
  assert.equal(closes, 1);
  assert.equal(disconnects, 1);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
});

test("rejected asynchronous shutdown reports do not prevent disconnect or leak rejections", async t => {
  const previousExit = process.exitCode;
  t.after(() => { process.exitCode = previousExit; });
  const signals = new EventEmitter();
  let disconnects = 0;
  let reports = 0;
  const shutdown = installShutdown({ close(callback) { callback(new Error("close failed")); } },
    async () => { disconnects++; }, {
      signals, async onFailure() { reports++; throw new Error("remote diagnostic failed"); },
    });
  await shutdown();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(disconnects, 1);
  assert.equal(reports, 1);
  assert.equal(process.exitCode, 1);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
});


test("asynchronous drain notification failure is reported without blocking cleanup", async () => {
  const events = [];
  const signals = new EventEmitter();
  let rejectDrain;
  const notification = new Promise((_resolve, reject) => { rejectDrain = reject; });
  const server = { close(callback) { events.push("close"); callback(); } };
  const shutdown = installShutdown(server, async () => { events.push("disconnect"); }, {
    signals,
    onDrain() { events.push("drain"); return notification; },
    onFailure(error) { events.push(error.message); },
  });
  const pending = shutdown();
  const timeout = new Promise((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("shutdown waited for drain notifier")), 1000);
    timer.unref();
  });
  await Promise.race([pending, timeout]);
  assert.deepEqual(events, ["drain", "close", "disconnect"]);
  assert.equal(signals.listenerCount("SIGTERM"), 0);
  rejectDrain(new Error("async drain notification failed"));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, ["drain", "close", "disconnect", "async drain notification failed"]);
});
