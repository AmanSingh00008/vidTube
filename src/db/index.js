import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDB = () => {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error("Set MONGO_URI before starting vidTube.");
  }

  return mongoose.connect(uri, {
    dbName: process.env.MONGO_DB_NAME || DB_NAME,
    serverSelectionTimeoutMS: 8000,
  });
};

export default connectDB;
