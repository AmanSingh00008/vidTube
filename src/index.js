import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";

function readPort(value = "4000") {
  const port = Number(value);
  if (!/^\d+$/.test(value) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }
  return port;
}

async function start() {
  const port = readPort(process.env.PORT);
  if (!process.env.MONGO_URI?.trim()) {
    throw new Error("Set MONGO_URI before starting vidTube.");
  }

  try {
    await connectDB();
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
