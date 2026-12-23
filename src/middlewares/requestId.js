import { randomUUID } from "node:crypto";
function requestId(req, res, next) {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}
export { requestId };
