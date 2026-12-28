import { ApiResponse } from "./ApiResponse.js";
import { sendProbeJson } from "./probeResponse.js";
function readinessProbe(isConnected) {
  return (req, res) => {
    const draining = req.app?.locals?.draining === true;
    const ready = !draining && isConnected();
    const status = ready ? 200 : 503;
    if (!ready) res.set("Retry-After", "5");
    return sendProbeJson(res, status, new ApiResponse(status, ready ? "READY" : "NOT_READY", draining ? "Application draining" : ready ? "Database connected" : "Database not connected"));
  };
}
export { readinessProbe };
