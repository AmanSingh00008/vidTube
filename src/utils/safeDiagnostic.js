// Logging is best-effort: neither a synchronous throw nor a rejected
// asynchronous result may interfere with serving a response.
function safeDiagnostic(log, event) {
  try {
    const result = log(JSON.stringify(event));
    // Attach a rejection handler immediately, without waiting for a remote sink.
    if (result && typeof result.then === "function") Promise.resolve(result).catch(() => {});
  } catch { /* Keep the original request/response outcome. */ }
}
export { safeDiagnostic };
