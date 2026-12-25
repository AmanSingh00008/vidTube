const asyncHandler = (requestHandler) => {
    return async (req, res, next) => {
        try {
            return await requestHandler(req, res, next);
        } catch (error) {
            // Handle both synchronous throws and rejected promises.
            // Express interprets falsy values and the route/router strings as control flow.
            // A rejected primitive is always a server failure instead.
            const failure = error !== null && typeof error === "object"
                ? error : new Error("Request handler failed");
            return next(failure);
        }
    };
};

export { asyncHandler };
