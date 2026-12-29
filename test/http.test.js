import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";

let server;
let base;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test("health check returns the success envelope", async () => {
  const response = await fetch(`${base}/api/v1/healthcheck`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    statusCode: 200,
    success: true,
    data: "OK",
    message: "Health check passed",
  });
});

test("an unknown API route returns a JSON 404", async () => {
  const response = await fetch(`${base}/api/v1/not-found`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    statusCode: 404,
    success: false,
    data: null,
    message: "Route not found",
    errors: [],
  });
});

test("login without required fields returns a validation response", async () => {
  const response = await fetch(`${base}/api/v1/users/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.message, "Email and password are required");
  assert.equal(body.success, false);
});

test("current-user requires sign-in", async () => {
  const response = await fetch(`${base}/api/v1/users/current-user`, { method: "POST" });
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.message, "Unauthorized");
  assert.equal(body.success, false);
});

test("HTTP parsers return actionable JSON for malformed and oversized bodies", async () => {
  const post = (body) => fetch(`${base}/api/v1/users/login`, {
    method: "POST", headers: { "content-type": "application/json" }, body,
  });
  const malformed = await post("{");
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).message, "Request body is not valid JSON");
  const oversized = await post(JSON.stringify({ padding: "x".repeat(17 * 1024) }));
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json()).message, "Request body is too large");
});


test("health probes support HEAD and reject malformed unsupported methods before parsing", async () => {
  const head = await fetch(`${base}/api/v1/healthcheck`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("cache-control"), "no-store");
  assert.equal(await head.text(), "");

  for (const path of ["/api/v1/healthcheck", "/api/v1/healthcheck/ready"]) {
    const response = await fetch(`${base}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
    });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).message, "Method not allowed");
  }
});

test("app rejects new work before body parsing when draining", async t => {
  app.locals.draining = true;
  t.after(() => { delete app.locals.draining; });
  const response = await fetch(`${base}/api/v1/users/login`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("retry-after"), "5");
  assert.equal(response.headers.get("connection"), "close");
  assert.deepEqual(await response.json(), { statusCode: 503, success: false, data: null, message: "Application is shutting down", errors: [] });
  const health = await fetch(`${base}/api/v1/healthcheck`);
  assert.equal(health.status, 200);
});
