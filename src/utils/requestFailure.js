import { safeDiagnostic } from "./safeDiagnostic.js";
// A broken diagnostics sink must never prevent the JSON error response.
function logRequestFailure(requestId, log = console.error) {
  safeDiagnostic(log, { event: "request_failed", requestId });
}
// A partial HTTP response cannot be replaced by a JSON error envelope.
// Close it without forwarding the original error to the framework's stack logger.
function closeFailedResponse(req, res, log = console.error) {
  logRequestFailure(req.requestId, log);
  if (!res.writableFinished && !res.destroyed) res.destroy();
}
export { logRequestFailure, closeFailedResponse };
