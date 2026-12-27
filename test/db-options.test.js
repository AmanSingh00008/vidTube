import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseOptions } from "../src/utils/dbOptions.js";
import { DB_NAME } from "../src/constants.js";
test("Mongo connection options preserve database name and default selection timeout", () => {
  assert.deepEqual(databaseOptions({}), { dbName: DB_NAME, serverSelectionTimeoutMS: 8000 });
  assert.deepEqual(databaseOptions({ MONGO_DB_NAME: "my_dev_db", MONGO_CONNECT_TIMEOUT_MS: "10000" }),
    { dbName: "my_dev_db", serverSelectionTimeoutMS: 10000 });
});
test("invalid and unbounded timeouts are rejected before connecting", () => {
  for (const value of ["", "0", "999", "60001", "1e4", "Infinity", "300.5"]) {
    assert.throws(() => databaseOptions({ MONGO_CONNECT_TIMEOUT_MS: value }), /MONGO_CONNECT_TIMEOUT_MS/);
  }
});

test("an explicitly blank or whitespace-containing database name is rejected before connecting", () => {
  for (const MONGO_DB_NAME of ["", "  ", " dev", "dev ", "my db", "dev\n", null]) {
    assert.throws(() => databaseOptions({ MONGO_DB_NAME }), /MONGO_DB_NAME/);
  }
  assert.equal(databaseOptions({ MONGO_DB_NAME: "dev-db_2" }).dbName, "dev-db_2");
});
