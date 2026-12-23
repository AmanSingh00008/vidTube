import mongoose from "mongoose";
import { databaseOptions } from "../utils/dbOptions.js";

const connectDB = (options = databaseOptions()) => {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error("Set MONGO_URI before starting vidTube.");
  }

  return mongoose.connect(uri, options);
};

export default connectDB;
