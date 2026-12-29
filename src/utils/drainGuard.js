// An already-open keep-alive socket may deliver another request while
// the listener is draining. Do not begin new application work in that window.
function drainGuard(req, res, next) {
  if (req.app?.locals?.draining !== true) return next();
  return res.set({
    "Cache-Control": "no-store",
    "Retry-After": "5",
    "Connection": "close",
  }).status(503).json({
    statusCode: 503, success: false, data: null,
    message: "Application is shutting down", errors: [],
  });
}
export { drainGuard };
