import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { configureHttpServer } from "../src/utils/httpServer.js";

test("HTTP receive timeouts are explicit and consistent", () => {
  const server = createServer();
  assert.equal(configureHttpServer(server), server);
  assert.equal(server.headersTimeout, 15000);
  assert.equal(server.requestTimeout, 300000);
  assert.equal(server.keepAliveTimeout, 5000);
  assert.equal(server.maxRequestsPerSocket, 1000);
  assert.ok(server.headersTimeout < server.requestTimeout);
});
