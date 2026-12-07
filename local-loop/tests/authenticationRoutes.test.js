import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters";

const sql = mock.fn();
mock.module(new URL("../src/models/db.js", import.meta.url), {
  exports: { default: sql }
});

function routeHandler(name) {
  return mock.fn((req, res) => res.json({
    handler: name,
    user: req.user ?? null,
    approvalStatus: req.body?.approvalStatus
  }));
}

const authHandlers = {
  checkToken: routeHandler("checkToken"),
  loginjwt: routeHandler("loginjwt"),
  loginOrganisation: routeHandler("loginOrganisation"),
  logoutjwt: routeHandler("logoutjwt")
};
const userHandlers = {
  getUser: routeHandler("getUser"),
  getUsers: routeHandler("getUsers"),
  patchUser: routeHandler("patchUser"),
  postUser: routeHandler("postUser"),
  removeUser: routeHandler("removeUser")
};
const organisationHandlers = {
  getOrganisation: routeHandler("getOrganisation"),
  getOrganisations: routeHandler("getOrganisations"),
  patchOrganisation: routeHandler("patchOrganisation"),
  patchOrganisationApproval: routeHandler("patchOrganisationApproval"),
  postOrganisation: routeHandler("postOrganisation"),
  removeOrganisation: routeHandler("removeOrganisation")
};

mock.module(new URL("../src/controllers/authController.js", import.meta.url), {
  exports: authHandlers
});
mock.module(new URL("../src/controllers/userController.js", import.meta.url), {
  exports: userHandlers
});
mock.module(new URL("../src/controllers/organisationController.js", import.meta.url), {
  exports: organisationHandlers
});

const { default: app } = await import("../src/app.js");
const handlers = [
  ...Object.values(authHandlers),
  ...Object.values(userHandlers),
  ...Object.values(organisationHandlers)
];

function createAccessToken(user) {
  return jwt.sign(user, process.env.JWT_SECRET, {
    algorithm: "HS256",
    issuer: "local-loop",
    audience: "local-loop-api",
    expiresIn: "3m"
  });
}

beforeEach(() => {
  handlers.forEach((handler) => handler.mock.resetCalls());
  sql.mock.resetCalls();
});

test("Authenticated user can access the current-user route", async () => {
  const response = await request(app)
    .get("/api/auth/me")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "user" })}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.handler, "checkToken");
  assert.deepEqual(response.body.user, { userID: 7, role: "user" });
  assert.equal(authHandlers.checkToken.mock.callCount(), 1);
});

test("Missing and invalid tokens are rejected", async () => {
  const missing = await request(app).get("/api/auth/me");
  assert.equal(missing.status, 401);

  const invalid = await request(app)
    .get("/api/auth/me")
    .set("Cookie", "token=not-a-valid-token");
  assert.equal(invalid.status, 401);
  assert.equal(authHandlers.checkToken.mock.callCount(), 0);
});

test("Organisation approval requires an authenticated administrator", async () => {
  const noToken = await request(app)
    .patch("/api/organisations/1/approval")
    .send({ approvalStatus: true });

  assert.equal(noToken.status, 401);
  assert.equal(organisationHandlers.patchOrganisationApproval.mock.callCount(), 0);

  const nonAdmin = await request(app)
    .patch("/api/organisations/1/approval")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "user" })}`)
    .send({ approvalStatus: true });

  assert.equal(nonAdmin.status, 403);
  assert.equal(organisationHandlers.patchOrganisationApproval.mock.callCount(), 0);
});

test("Administrator can approve an organisation with a valid token", async () => {
  const response = await request(app)
    .patch("/api/organisations/1/approval")
    .set("Cookie", `token=${createAccessToken({ userID: 7, role: "admin" })}`)
    .send({ approvalStatus: true });

  assert.equal(response.status, 200);
  assert.equal(response.body.handler, "patchOrganisationApproval");
  assert.equal(response.body.approvalStatus, true);
  assert.equal(organisationHandlers.patchOrganisationApproval.mock.callCount(), 1);
});
