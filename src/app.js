import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createResponseTiming } from './middlewares/responseTiming.js';
import { requestId } from './middlewares/requestId.js';
import { apiHeaders } from './middlewares/apiHeaders.js';
import { errorHandler } from './middlewares/error.middlewares.js';
import { ApiError } from './utils/ApiError.js';
import healthcheckRouter from './routes/healthcheck.routes.js';
import userRouter from './routes/user.routes.js';
import { drainGuard } from "./utils/drainGuard.js";
const app = express();
app.disable("x-powered-by");
app.use("/api", apiHeaders, requestId, createResponseTiming());
app.use(cookieParser());
app.use(cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
}));

// Probes do not consume request bodies. Reject unsupported probe methods
// before a body parser can return an unrelated malformed-body error.
app.use("/api/v1/healthcheck", healthcheckRouter);

// Health probes remain available while draining; application work does not.
app.use(drainGuard);

// common middlewares
app.use(express.json({limit: '16kb'}));
app.use(express.urlencoded({extended: true, limit: '16kb'}));
app.use(express.static('public'));

// Account routes are mounted after body parsers.
app.use("/api/v1/users", userRouter)
app.use((_req, _res, next) => next(new ApiError(404, "Route not found")));
app.use(errorHandler);
export { app };
