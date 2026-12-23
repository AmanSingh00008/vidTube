import {Router} from "express";
import { healthCheck, readinessCheck } from "../controllers/healthcheck.controllers.js";

import { requireProbeMethod } from "../middlewares/probeMethod.js";

const router = Router();
router.all(["/", "/ready"], requireProbeMethod);
router.route("/").get(healthCheck);
router.route("/ready").get(readinessCheck);

export default router;
