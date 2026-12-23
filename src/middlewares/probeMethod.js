import { ApiError } from "../utils/ApiError.js";

function requireProbeMethod(req, res, next) {
  if (req.method === "GET" || req.method === "HEAD") return next();
  res.set("Allow", "GET, HEAD").set("Cache-Control", "no-store");
  return next(new ApiError(405, "Method not allowed"));
}
export { requireProbeMethod };
