import { ApiResponse } from "./ApiResponse.js";
import { sendProbeJson } from "./probeResponse.js";
function readinessProbe(isConnected) {
  return (_req, res) => {
    const ready = isConnected();
    const status = ready ? 200 : 503;
    if (!ready) res.set("Retry-After", "5");
    return sendProbeJson(res, status, new ApiResponse(status, ready ? "READY" : "NOT_READY", ready ? "Database connected" : "Database not connected"));
  };
}
export { readinessProbe };
