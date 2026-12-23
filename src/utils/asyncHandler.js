const asyncHandler = (requestHandler) => {
    return async (req, res, next) => {
        try {
            return await requestHandler(req, res, next);
        } catch (error) {
            // Handle both synchronous throws and rejected promises.
            return next(error);
        }
    };
};

export { asyncHandler };
