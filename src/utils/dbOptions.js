import { DB_NAME } from "../constants.js";
function databaseOptions(env = process.env) {
  const value = env.MONGO_CONNECT_TIMEOUT_MS;
  const timeout = value === undefined ? 8000 : Number(value);
  if ((value !== undefined && !/^\d+$/.test(value)) ||
      !Number.isSafeInteger(timeout) || timeout < 1000 || timeout > 60000) {
    throw new Error("MONGO_CONNECT_TIMEOUT_MS must be an integer from 1000 to 60000.");
  }
  return {
    dbName: env.MONGO_DB_NAME || DB_NAME,
    serverSelectionTimeoutMS: timeout,
  };
}
export { databaseOptions };
