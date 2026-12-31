import assert from "node:assert/strict";
import { test } from "node:test";
import { User } from "../src/models/user.models.js";
import { registerUser, loginUser } from "../src/controllers/user.controllers.js";

async function errorFor(handler, body) {
  let error;
  await handler({ body }, {}, (failure) => { error = failure; });
  assert.ok(error, "expected a forwarded ApiError");
  return error;
}

test("invalid registration fields never reach database lookup", async (t) => {
  const find = t.mock.method(User, "findOne", async () => null);
  const valid = { fullname: "Example Name", username: "example", email: "example@example.test", password: "test-password" };
  for (const body of [undefined, null, {}, ...Object.keys(valid).flatMap((field) =>
    [undefined, null, "", "   ", 42, [], {}].map((value) => ({ ...valid, [field]: value }))
  )]) {
    const error = await errorFor(registerUser, body);
    assert.equal(error.statusCode, 400);
    assert.equal(error.message, "All fields are required");
  }
  assert.equal(find.mock.callCount(), 0);
});

test("malformed login body is rejected before database access", async (t) => {
  const find = t.mock.method(User, "findOne", async () => null);
  const valid = { email: "example@example.test", password: "test-password" };
  for (const body of [undefined, null, {}, ...Object.keys(valid).flatMap((field) =>
    [undefined, null, "", 42, [], {}].map((value) => ({ ...valid, [field]: value }))
  ), { ...valid, email: "   " }]) {
    const error = await errorFor(loginUser, body);
    assert.equal(error.statusCode, 400);
    assert.equal(error.message, "Email and password are required");
  }
  assert.equal(find.mock.callCount(), 0);
});

test("well-formed fields preserve normal duplicate and unknown-user handling", async (t) => {
  const find = t.mock.method(User, "findOne", async () => ({ _id: "synthetic" }));
  const body = { fullname: "Example Name", username: "example", email: "example@example.test", password: "test-password" };
  const duplicate = await errorFor(registerUser, body);
  assert.equal(duplicate.statusCode, 409);
  find.mock.mockImplementation(async () => null);
  const unknown = await errorFor(loginUser, body);
  assert.equal(unknown.statusCode, 404);
  assert.equal(find.mock.callCount(), 2);
});
