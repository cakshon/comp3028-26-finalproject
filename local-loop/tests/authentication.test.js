import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters";

const sql = mock.fn();
mock.module(new URL("../src/models/db.js", import.meta.url), {
  exports: { default: sql }
});

const { default: app } = await import("../src/app.js");

function createAccessToken(user) {
  return jwt.sign(user, process.env.JWT_SECRET, {
    algorithm: "HS256",
    issuer: "local-loop",
    audience: "local-loop-api",
    expiresIn: "3m"
  });
}

beforeEach(() => {
  sql.mock.resetCalls();
  sql.mock.mockImplementation(async () => {
    throw new Error("Unexpected database call");
  });
});

function tokenCookie(response) {
  return response.headers["set-cookie"]?.[0]?.split(";")[0];
}

test("user registration stores a bcrypt hash and does not expose it", async () => {
  sql.mock.mockImplementation(async () => [{
    userID: 7,
    fullName: "Jane Doe",
    email: "jane.doe@example.com",
    isAdmin: false
  }]);

  const response = await request(app)
    .post("/api/register/user")
    .send({
      userID: 7,
      fullName: "Jane Doe",
      email: "jane.doe@example.com",
      password: "12J3Jane-Doe"
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.passwordHash, undefined);
  const [, , , , passwordHash] = sql.mock.calls[0].arguments;
  assert.equal(await bcrypt.compare("12J3Jane-Doe", passwordHash), true);
});

test("user registration cannot set administrator status", async () => {
  const response = await request(app)
    .post("/api/register/user")
    .send({
      userID: 7,
      fullName: "Jane Doe",
      email: "jane.doe@example.com",
      password: "12J3Jane-Doe",
      isAdmin: true
    });

  assert.equal(response.status, 400);
  assert.equal(sql.mock.callCount(), 0);
});

test("user registration rejects passwords shorter than 8 characters", async () => {
  const response = await request(app)
    .post("/api/register/user")
    .send({
      userID: 7,
      fullName: "Jane Doe",
      email: "jane.doe@example.com",
      password: "short"
    });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    error: "Password must be at least 8 characters long."
  });
  assert.equal(sql.mock.callCount(), 0);
});

test("user registration rejects passwords exceeding 72 bytes", async () => {
  const response = await request(app)
    .post("/api/register/user")
    .send({
      userID: 7,
      fullName: "Jane Doe",
      email: "jane.doe@example.com",
      password: "a".repeat(73)
    });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: "Password is too long." });
  assert.equal(sql.mock.callCount(), 0);
});

test("login sets a short-lived JWT in an HTTP-only cookie", async () => {
  sql.mock.mockImplementation(async () => [{
    userID: 7,
    passwordHash: await bcrypt.hash("12J3Jane-Doe", 4),
    isAdmin: false
  }]);

  const response = await request(app)
    .post("/api/auth/login")
    .send({ userID: 7, password: "12J3Jane-Doe" });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.userID, 7);
  assert.equal(response.body.user.role, "user");
  assert.equal(response.body.expiresIn, 180);

  const setCookie = response.headers["set-cookie"][0];
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.match(setCookie, /Max-Age=180/i);

  const token = decodeURIComponent(tokenCookie(response).slice("token=".length));
  const claims = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: "local-loop",
    audience: "local-loop-api"
  });
  assert.equal(claims.userID, 7);
  assert.equal(claims.role, "user");
  assert.equal(claims.exp - claims.iat, 180);
});

test("login rejects invalid credentials and clears an existing token cookie", async () => {
  sql.mock.mockImplementation(async () => []);

  const response = await request(app)
    .post("/api/auth/login")
    .set("Cookie", "token=old-token")
    .send({ userID: 7, password: "12J3Jane-Doe" });

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: "Invalid userID or password." });
  assert.match(response.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/i);
});

test("authenticated user can access the current-user route", async () => {
  const response = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "user" })}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.userID, 7);
  assert.equal(response.body.user.role, "user");
  assert.equal(sql.mock.callCount(), 0);
});

test("missing and invalid tokens are rejected", async () => {
  const missing = await request(app).get("/api/auth/me");
  assert.equal(missing.status, 401);

  const invalid = await request(app)
    .get("/api/auth/me")
    .set("Cookie", "token=not-a-valid-token");
  assert.equal(invalid.status, 401);
});

test("organisation approval requires an authenticated administrator", async () => {
  const noToken = await request(app)
    .patch("/api/organisations/1/approval")
    .send({ approvalStatus: true });

  assert.equal(noToken.status, 401);
  assert.equal(sql.mock.callCount(), 0);

  const nonAdmin = await request(app)
    .patch("/api/organisations/1/approval")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "user" })}`)
    .send({ approvalStatus: true });

  assert.equal(nonAdmin.status, 403);
  assert.equal(sql.mock.callCount(), 0);
});

test("administrator can approve an organisation with a valid token", async () => {
  sql.mock.mockImplementation(async () => [{
    organisationID: 1,
    organisationName: "Test Organisation",
    contactEmail: "contact@example.com",
    approvalStatus: true
  }]);

  const response = await request(app)
    .patch("/api/organisations/1/approval")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "admin" })}`)
    .send({ approvalStatus: true });

  assert.equal(response.status, 200);
  assert.equal(response.body.approvalStatus, true);
  assert.equal(sql.mock.callCount(), 1);
});

test("logout clears the JWT cookie", async () => {
  const response = await request(app)
    .post("/api/auth/logout")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "user" })}`);

  assert.equal(response.status, 204);
  assert.match(response.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/i);
});
