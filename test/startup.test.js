import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../src/index.js", import.meta.url));
for (const [name, env, pattern] of [
  ["invalid port", { PORT: "65536", MONGO_URI: "mongodb://127.0.0.1:1/test" }, /PORT must be an integer/],
  ["missing Mongo URI", { PORT: "4000", MONGO_URI: "" }, /Set MONGO_URI/],
]) {
  test(`startup rejects ${name} before opening a connection`, () => {
    const result = spawnSync(process.execPath, [entry], {
      cwd: tmpdir(), env: { ...process.env, ...env }, encoding: "utf8", timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, pattern);
    assert.doesNotMatch(result.stdout, /API listening/);
  });
}
