import mongoose from "mongoose";
import { readinessProbe } from "../utils/probe.js";
import { sendProbeJson } from "../utils/probeResponse.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const healthCheck = asyncHandler(async (req, res) => {
  return sendProbeJson(res, 200, new ApiResponse(200, "OK", "Health check passed"));
});

const readinessCheck = readinessProbe(() => mongoose.connection.readyState === 1);

export { healthCheck, readinessCheck };


