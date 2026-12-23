import mongoose from "mongoose";
import { readinessProbe } from "../utils/probe.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const healthCheck = asyncHandler(async (req, res) => {
  return res
  .set("Cache-Control", "no-store")
  .status(200)
  .json(new ApiResponse(200, "OK", "Health check passed"))
});

const readinessCheck = readinessProbe(() => mongoose.connection.readyState === 1);

export { healthCheck, readinessCheck };


