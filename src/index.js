import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";

import { configureHttpServer } from "./utils/httpServer.js";
import { installShutdown } from "./utils/shutdown.js";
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

  const server = await new Promise((resolve, reject) => {
    const listener = configureHttpServer(app.listen(port));
    const onError = () => {
      listener.off("listening", onListening);
      reject(new Error(`Could not listen on port ${port}.`));
    };
    const onListening = () => {
      listener.off("error", onError);
      resolve(listener);
    };
    listener.once("listening", onListening);
    listener.once("error", onError);
  });
  installShutdown(server, () => mongoose.disconnect(), {
    onDrain: () => { app.locals.draining = true; },
  });
  console.log(`vidTube API listening on port ${port}.`);
}

start().catch(async (error) => {
  console.error(error.message);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
});
