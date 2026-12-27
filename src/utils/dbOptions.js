import { DB_NAME } from "../constants.js";
function databaseOptions(env = process.env) {
  const value = env.MONGO_CONNECT_TIMEOUT_MS;
  const timeout = value === undefined ? 8000 : Number(value);
  if ((value !== undefined && !/^\d+$/.test(value)) ||
      !Number.isSafeInteger(timeout) || timeout < 1000 || timeout > 60000) {
    throw new Error("MONGO_CONNECT_TIMEOUT_MS must be an integer from 1000 to 60000.");
  }
  const dbName = env.MONGO_DB_NAME === undefined ? DB_NAME : env.MONGO_DB_NAME;
  // Explicit empty or whitespace-containing names should fail instead of
  // selecting an unintended database or deferring to a driver error.
  if (typeof dbName !== "string" || !dbName || /\s/.test(dbName)) {
    throw new Error("MONGO_DB_NAME must be a non-empty name without whitespace.");
  }
  return {
    dbName,
    serverSelectionTimeoutMS: timeout,
  };
}
export { databaseOptions };
