import {Router} from "express";
import { healthCheck, readinessCheck } from "../controllers/healthcheck.controllers.js";

const router = Router();
router.route("/").get(healthCheck);
router.route("/ready").get(readinessCheck);

export default router;
