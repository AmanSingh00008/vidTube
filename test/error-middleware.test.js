import { test } from "node:test";
import assert from "node:assert/strict";
import { errorHandler } from "../src/middlewares/error.middlewares.js";
import { ApiError } from "../src/utils/ApiError.js";

function responseFor(error) {
    let status;
    let body;
    errorHandler(error, { requestId: "synthetic-test-id" }, {
        headersSent: false,
        status(code) { status = code; return this; },
        json(value) { body = value; return this; },
    }, () => assert.fail("unexpected forwarding"));
    return { status, body };
}

test("unclassified middleware errors retain 4xx status without exposing details", () => {
    for (const error of [
        { status: 429, message: "secret details", errors: ["private"], stack: "private stack" },
        { statusCode: 429, message: "secret details" },
    ]) {
        assert.deepEqual(responseFor(error), {
            status: 429,
            body: { statusCode: 429, message: "Request could not be processed", success: false, data: null, errors: [] },
        });
    }
});

test("recognized client errors retain their intended status and safe message", () => {
    assert.equal(responseFor(new ApiError(422, "Invalid input")).body.message, "Invalid input");
    const parser = responseFor({ type: "entity.too.large", status: 400, message: "private data" });
    assert.equal(parser.status, 413);
    assert.equal(parser.body.message, "Request body is too large");
    const upload = responseFor({ name: "MulterError", code: "LIMIT_FILE_SIZE", status: 400 });
    assert.equal(upload.status, 413);
    assert.equal(upload.body.message, "Invalid upload");
});
