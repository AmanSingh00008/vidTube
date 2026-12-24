const errors = new Map([
    ["entity.parse.failed", [400, "Request body is not valid JSON"]],
    ["entity.too.large", [413, "Request body is too large"]],
    ["encoding.unsupported", [415, "Unsupported request body encoding or charset"]],
    ["charset.unsupported", [415, "Unsupported request body encoding or charset"]],
    ["request.aborted", [400, "Request body was interrupted"]],
    ["request.size.invalid", [400, "Request body length is invalid"]],
    ["querystring.parse.rangeError", [400, "Request parameters are nested too deeply"]],
    ["parameters.too.many", [413, "Too many request parameters"]],
]);
function parserError(error) {
    const match = errors.get(error?.type);
    if (match) return { statusCode: match[0], message: match[1] };
    // Parser errors such as invalid compressed data may lack a type.
    if (error?.status === 400 && error?.expose === true) {
        return { statusCode: 400, message: "Request body could not be processed" };
    }
    return null;
}
export { parserError };
