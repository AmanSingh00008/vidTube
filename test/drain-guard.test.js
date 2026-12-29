import { connect } from "node:net";
import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import express from "express";
import { drainGuard } from "../src/utils/drainGuard.js";

test("the drain guard rejects new requests before parsing and keeps probes available", async t => {
  const app = express();
  let handled = 0;
  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use(drainGuard);
  app.use(express.json());
  app.post("/work", (_req, res) => { handled++; res.json({ ok: true }); });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = body => fetch(base + "/work", {
    method: "POST", headers: { "Content-Type": "application/json" }, body,
  });

  const active = await send("{}");
  assert.equal(active.status, 200);
  assert.deepEqual(await active.json(), { ok: true });
  app.locals.draining = true;
  // Even malformed input should not reach the JSON parser or a handler.
  const draining = await send("{");
  assert.equal(draining.status, 503);
  assert.equal(draining.headers.get("cache-control"), "no-store");
  assert.equal(draining.headers.get("retry-after"), "5");
  assert.equal(draining.headers.get("connection"), "close");
  assert.deepEqual(await draining.json(), { statusCode: 503, success: false, data: null, message: "Application is shutting down", errors: [] });
  assert.equal(handled, 1);
  const health = await fetch(base + "/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });
});

test("drain applies only for an explicit true flag", () => {
  let calls = 0;
  for (const req of [{}, { app: {} }, { app: { locals: { draining: false } } }]) {
    drainGuard(req, {}, () => calls++);
  }
  assert.equal(calls, 3);
});

test("a request pipelined on an active connection is refused during listener shutdown", { timeout: 4000 }, async t => {
  const app = express();
  let handled = 0;
  let finishFirst;
  let firstStartedResolve;
  const firstStarted = new Promise(resolve => { firstStartedResolve = resolve; });
  app.use(drainGuard);
  app.get("/work", (_req, res) => {
    handled++;
    if (handled === 1) {
      finishFirst = () => res.json({ first: true });
      firstStartedResolve();
    } else {
      res.json({ unexpected: true });
    }
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.closeAllConnections();
    if (server.listening) server.close();
  });
  await once(server, "listening");
  const socket = connect(server.address().port, "127.0.0.1");
  t.after(() => socket.destroy());
  await once(socket, "connect");
  let response = "";
  socket.setEncoding("utf8");
  socket.on("data", chunk => { response += chunk; });
  const closed = once(socket, "close");
  const send = () => socket.write("GET /work HTTP/1.1\r\nHost: localhost\r\nConnection: keep-alive\r\n\r\n");
  send();
  await firstStarted;
  app.locals.draining = true;
  const stopped = new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  server.closeIdleConnections();
  // The existing socket is still active and can send another request.
  send();
  finishFirst();
  await closed;
  await stopped;
  assert.equal(handled, 1);
  assert.match(response, /HTTP\/1\.1 200 OK/);
  assert.match(response, /HTTP\/1\.1 503 Service Unavailable/);
  assert.match(response, /Application is shutting down/);
});
