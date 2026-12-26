import { logRequestFailure, closeFailedResponse } from "../utils/requestFailure.js";
import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

import { parserError } from "../utils/parserError.js";

const errorHandler = (error, _req, res, next) => {
    if (res.headersSent) return closeFailedResponse(_req, res);

    let statusCode = 500;
    let message = "Internal Server Error";
    let errors = [];

    const parserFailure = parserError(error);
    const clientStatus = error?.status ?? error?.statusCode;
    if (error instanceof ApiError &&
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 && error.statusCode < 500) {
        statusCode = error.statusCode;
        message = error.message;
        errors = Array.isArray(error.errors) ? error.errors : [];
    } else if (parserFailure) {
        ({ statusCode, message } = parserFailure);
    } else if (error instanceof mongoose.Error.ValidationError ||
               error instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid request data";
    } else if (error?.name === "MulterError") {
        statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        message = "Invalid upload";
    } else if (Number.isInteger(clientStatus) && clientStatus >= 400 && clientStatus < 500) {
        // Preserve middleware HTTP status without leaking untrusted error text.
        statusCode = clientStatus;
        message = "Request could not be processed";
    }

    if (statusCode === 500) {
        logRequestFailure(_req.requestId);
    }
    return res.status(statusCode).json({ statusCode, message, success: false, data: null, errors });
};

export { errorHandler };
