import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { readStartupConfig } from "../src/utils/startupConfig.js";
import { databaseOptions } from "../src/utils/dbOptions.js";
const sample = parseEnv(readFileSync(new URL("../.env.example", import.meta.url), "utf8"));
test("local template supplies usable loopback startup configuration only", () => {
  assert.deepEqual(Object.keys(sample).sort(), ["CORS_ORIGIN", "MONGO_CONNECT_TIMEOUT_MS", "MONGO_DB_NAME", "MONGO_URI", "PORT"]);
  assert.equal(sample.MONGO_URI, "mongodb://127.0.0.1:27017");
  assert.equal(sample.CORS_ORIGIN, "http://localhost:5173");
  assert.equal(readStartupConfig(sample).port, 4000);
  assert.deepEqual(databaseOptions(sample), { dbName: "vidTube", serverSelectionTimeoutMS: 8000 });
});
