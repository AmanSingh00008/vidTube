import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createResponseTiming } from './middlewares/responseTiming.js';
import { requestId } from './middlewares/requestId.js';
import { apiHeaders } from './middlewares/apiHeaders.js';
import { errorHandler } from './middlewares/error.middlewares.js';
import { ApiError } from './utils/ApiError.js';
const app = express();
app.disable("x-powered-by");
app.use("/api", apiHeaders, requestId, createResponseTiming());
app.use(cookieParser());
app.use(cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
}));

// common middlewares
app.use(express.json({limit: '16kb'}));
app.use(express.urlencoded({extended: true, limit: '16kb'}));
app.use(express.static('public'));

// import routes
import healthcheckRouter from './routes/healthcheck.routes.js';

import userRouter from './routes/user.routes.js';

// routes

app.use("/api/v1/healthcheck", healthcheckRouter)
app.use("/api/v1/users", userRouter)
app.use((_req, _res, next) => next(new ApiError(404, "Route not found")));
app.use(errorHandler);
export { app };
