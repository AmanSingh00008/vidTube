import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";

import { databaseOptions } from "./utils/dbOptions.js";
import { readStartupConfig } from "./utils/startupConfig.js";

async function start() {
  const { port } = readStartupConfig();

  const options = databaseOptions();
  try {
    await connectDB(options);
  } catch {
    throw new Error("MongoDB connection failed. Check MONGO_URI and server availability.");
  }

  await new Promise((resolve, reject) => {
    const server = app.listen(port, resolve);
    server.once("error", () => reject(new Error(`Could not listen on port ${port}.`)));
  });
  console.log(`vidTube API listening on port ${port}.`);
}

start().catch(async (error) => {
  console.error(error.message);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
});
