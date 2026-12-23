import { test } from "node:test";
import assert from "node:assert/strict";
import { readStartupConfig } from "../src/utils/startupConfig.js";
const env = { MONGO_URI: "mongodb://localhost/test" };
test("default and valid startup ports are returned as numbers", () => {
  assert.deepEqual(readStartupConfig(env), { port: 4000 });
  assert.deepEqual(readStartupConfig({ ...env, PORT: "65535" }), { port: 65535 });
});
test("invalid startup ports fail before database access", () => {
  for (const PORT of ["", "0", "-1", "65536", "4e3", "40.5", " 4000 "]) {
    assert.throws(() => readStartupConfig({ ...env, PORT }), /PORT must be an integer/);
  }
});
test("empty database URI is rejected and never returned in configuration output", () => {
  assert.throws(() => readStartupConfig({ MONGO_URI: " " }), /Set MONGO_URI/);
  assert.throws(() => readStartupConfig({}), /Set MONGO_URI/);
});
