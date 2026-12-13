import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

const parserErrors = {
    "entity.parse.failed": [400, "Request body is not valid JSON"],
    "entity.too.large": [413, "Request body is too large"],
};

const errorHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    let statusCode = 500;
    let message = "Internal Server Error";
    let errors = [];

    if (error instanceof ApiError &&
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 && error.statusCode < 500) {
        statusCode = error.statusCode;
        message = error.message;
        errors = Array.isArray(error.errors) ? error.errors : [];
    } else if (Object.hasOwn(parserErrors, error?.type)) {
        [statusCode, message] = parserErrors[error.type];
    } else if (error instanceof mongoose.Error.ValidationError ||
               error instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid request data";
    } else if (error?.name === "MulterError") {
        statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        message = "Invalid upload";
    }

    return res.status(statusCode).json({ statusCode, message, success: false, data: null, errors });
};

export { errorHandler };
