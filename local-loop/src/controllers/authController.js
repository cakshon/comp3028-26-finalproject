import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import sql from "../models/db.js";
import { readID, readPassword, rejectUnknownFields } from "../middlewares/validation.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
  maxAge: 3 * 60 * 1000
};

const clearCookieOptions = {
  httpOnly: cookieOptions.httpOnly,
  secure: cookieOptions.secure,
  sameSite: cookieOptions.sameSite,
  path: cookieOptions.path
};

export async function loginjwt(req, res) {
  const body = req.body ?? {};
  rejectUnknownFields(body, ["userID", "password"], "Only userID and password can be provided.");
  const userID = readID(body.userID, "userID");
  const password = readPassword(body.password);
  const [userRecord] = await sql`
    SELECT userid AS "userID", fullname AS "fullName",
           passwordhash AS "passwordHash",
           isadmin AS "isAdmin"
    FROM Users
    WHERE userid = ${userID}
  `;

  if (!userRecord?.passwordHash || !(await bcrypt.compare(password, userRecord.passwordHash))) {
    return res
      .clearCookie("token", clearCookieOptions)
      .status(401)
      .json({ error: "Invalid userID or password." });
  }

  const user = {
    userID: userRecord.userID,
    fullName: userRecord.fullName,
    role: userRecord.isAdmin ? "admin" : "user"
  };
  const token = jwt.sign(user, process.env.JWT_SECRET, {
    algorithm: "HS256",
    issuer: "local-loop",
    audience: "local-loop-api",
    expiresIn: "3m"
  });

  return res
    .cookie("token", token, cookieOptions)
    .json({ user, expiresIn: 180 });
}

export async function loginOrganisation(req, res) {
  const body = req.body ?? {};
  rejectUnknownFields(
    body,
    ["organisationID", "password"],
    "Only organisationID and password can be provided."
  );
  const organisationID = readID(body.organisationID, "organisationID");
  const password = readPassword(body.password);
  const [organisationRecord] = await sql`
    SELECT organisationid AS "organisationID",
           organisationname AS "organisationName",
           passwordhash AS "passwordHash",
           approvalstatus AS "approvalStatus"
    FROM organisation
    WHERE organisationid = ${organisationID}
  `;

  if (
    !organisationRecord?.passwordHash
    || !(await bcrypt.compare(password, organisationRecord.passwordHash))
  ) {
    return res
      .clearCookie("token", clearCookieOptions)
      .status(401)
      .json({ error: "Invalid organisationID or password." });
  }

  const organisation = {
    organisationID: organisationRecord.organisationID,
    organisationName: organisationRecord.organisationName,
    approvalStatus: organisationRecord.approvalStatus,
    role: "organisation"
  };
  const token = jwt.sign(organisation, process.env.JWT_SECRET, {
    algorithm: "HS256",
    issuer: "local-loop",
    audience: "local-loop-api",
    expiresIn: "3m"
  });

  return res
    .cookie("token", token, cookieOptions)
    .json({ organisation, expiresIn: 180 });
}

export function checkToken(req, res) {
  return res.json({ message: "Token is valid.", user: req.user });
}

export function logoutjwt(req, res) {
  return res
    .clearCookie("token", clearCookieOptions)
    .status(204)
    .send();
}
