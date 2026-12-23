function readPort(value = "4000") {
  const port = Number(value);
  if (!/^\d+$/.test(value) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }
  return port;
}
function readStartupConfig(env = process.env) {
  const port = readPort(env.PORT);
  if (typeof env.MONGO_URI !== "string" || !env.MONGO_URI.trim()) {
    throw new Error("Set MONGO_URI before starting vidTube.");
  }
  return { port };
}
export { readStartupConfig };
