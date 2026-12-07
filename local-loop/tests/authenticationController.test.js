import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters";

const sql = mock.fn();
mock.module(new URL("../src/models/db.js", import.meta.url), {
  exports: { default: sql }
});

const { loginjwt, logoutjwt } = await import("../src/controllers/authController.js");
const { postUser } = await import("../src/controllers/userController.js");

function createResponse() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies ??= {};
      this.cookies[name] = { value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookies ??= {};
      this.clearedCookies[name] = options;
      return this;
    }
  };
}

beforeEach(() => {
  sql.mock.resetCalls();
  sql.mock.mockImplementation(async () => {
    throw new Error("Unexpected database call");
  });
});

test("User registration stores a bcrypt hash and does not expose it", async () => {
  sql.mock.mockImplementation(async () => [{
    userID: 7,
    fullName: "Jane Doe",
    email: "jane.doe@example.com",
    isAdmin: false
  }]);

  const res = createResponse();
  await postUser({
    body: {
      userID: 7,
      fullName: "Jane Doe",
      email: "jane.doe@example.com",
      password: "12J3Jane-Doe"
    }
  }, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.passwordHash, undefined);
  const [, , , , passwordHash] = sql.mock.calls[0].arguments;
  assert.equal(await bcrypt.compare("12J3Jane-Doe", passwordHash), true);
});

test("User registration cannot set administrator status", async () => {
  await assert.rejects(
    postUser({
      body: {
        userID: 7,
        fullName: "Jane Doe",
        email: "jane.doe@example.com",
        password: "12J3Jane-Doe",
        isAdmin: true
      }
    }, createResponse()),
    { status: 400 }
  );
  assert.equal(sql.mock.callCount(), 0);
});

test("User registration rejects passwords shorter than 8 characters", async () => {
  await assert.rejects(
    postUser({
      body: {
        userID: 7,
        fullName: "Jane Doe",
        email: "jane.doe@example.com",
        password: "short"
      }
    }, createResponse()),
    {
      status: 400,
      message: "Password must be at least 8 characters long."
    }
  );
  assert.equal(sql.mock.callCount(), 0);
});

test("User registration rejects passwords exceeding 72 bytes", async () => {
  await assert.rejects(
    postUser({
      body: {
        userID: 7,
        fullName: "Jane Doe",
        email: "jane.doe@example.com",
        password: "a".repeat(73)
      }
    }, createResponse()),
    { status: 400, message: "Password is too long." }
  );
  assert.equal(sql.mock.callCount(), 0);
});

test("Login sets a short-lived JWT in an HTTP-only cookie", async () => {
  sql.mock.mockImplementation(async () => [{
    userID: 7,
    fullName: "Jane Doe",
    passwordHash: await bcrypt.hash("12J3Jane-Doe", 4),
    isAdmin: false
  }]);

  const res = createResponse();
  await loginjwt({ body: { userID: 7, password: "12J3Jane-Doe" } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.user.userID, 7);
  assert.equal(res.body.user.role, "user");
  assert.equal(res.body.expiresIn, 180);
  assert.equal(res.cookies.token.options.httpOnly, true);
  assert.equal(res.cookies.token.options.sameSite, "strict");
  assert.equal(res.cookies.token.options.maxAge, 180000);

  const claims = jwt.verify(res.cookies.token.value, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: "local-loop",
    audience: "local-loop-api"
  });
  assert.equal(claims.userID, 7);
  assert.equal(claims.role, "user");
  assert.equal(claims.exp - claims.iat, 180);
});

test("Login rejects invalid credentials and clears an existing token cookie", async () => {
  sql.mock.mockImplementation(async () => []);
  const res = createResponse();

  await loginjwt({ body: { userID: 7, password: "12J3Jane-Doe" } }, res);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: "Invalid userID or password." });
  assert.ok(res.clearedCookies.token);
});

test("Logout clears the JWT cookie", () => {
  const res = createResponse();

  logoutjwt({}, res);

  assert.equal(res.statusCode, 204);
  assert.ok(res.clearedCookies.token);
});
