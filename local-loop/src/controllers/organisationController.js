import bcrypt from "bcrypt";
import sql from "../models/db.js";
import {
  readEmail,
  readID,
  readName,
  readPassword,
  rejectUnknownFields
} from "../middlewares/validation.js";

const organisationFields = sql`organisationid AS "organisationID", organisationname AS "organisationName", contactemail AS "contactEmail", approvalstatus AS "approvalStatus"`;

function requireOrganisation(organisation) {
  if (!organisation) {
    const error = new Error("Organisation not found.");
    error.status = 404;
    throw error;
  }
  return organisation;
}

function requireOrganisationAccess(req, organisationID) {
  if (
    req.user.role !== "admin"
    && req.user.organisationID !== organisationID
  ) {
    const error = new Error("You can only manage your own organisation account.");
    error.status = 403;
    throw error;
  }
}

export async function postOrganisation(req, res) {
  const body = req.body ?? {};
  rejectUnknownFields(
    body,
    ["organisationID", "organisationName", "contactEmail", "password"],
    "Only organisationID, organisationName, contactEmail, and password can be provided."
  );
  const organisationID = readID(body.organisationID, "organisationID");
  const organisationName = readName(body.organisationName, "organisationName");
  const contactEmail = readEmail(body.contactEmail, "contactEmail");
  const passwordHash = await bcrypt.hash(readPassword(body.password), 12);
  const [organisation] = await sql`
    INSERT INTO organisation (
      organisationid, organisationname, contactemail, passwordhash
    )
    VALUES (${organisationID}, ${organisationName}, ${contactEmail}, ${passwordHash})
    RETURNING ${organisationFields}
  `;
  return res.status(201).json(organisation);
}

export async function getOrganisations(req, res) {
  const organisations = await sql`
    SELECT ${organisationFields}
    FROM organisation
    ORDER BY organisationid
  `;
  return res.json(organisations);
}

export async function getOrganisation(req, res) {
  const organisationID = readID(req.params.organisationID, "organisationID");
  requireOrganisationAccess(req, organisationID);
  const [organisation] = await sql`
    SELECT ${organisationFields}
    FROM organisation
    WHERE organisationid = ${organisationID}
  `;
  return res.json(requireOrganisation(organisation));
}

export async function patchOrganisation(req, res) {
  rejectUnknownFields(
    req.body,
    ["organisationName", "contactEmail"],
    "Only organisationName and contactEmail can be updated."
  );
  const organisationName = req.body.organisationName === undefined
    ? null
    : readName(req.body.organisationName, "organisationName");
  const contactEmail = req.body.contactEmail === undefined
    ? null
    : readEmail(req.body.contactEmail, "contactEmail");
  const organisationID = readID(req.params.organisationID, "organisationID");
  requireOrganisationAccess(req, organisationID);
  const [organisation] = await sql`
    UPDATE organisation
    SET organisationname = COALESCE(${organisationName}, organisationname),
        contactemail = COALESCE(${contactEmail}, contactemail)
    WHERE organisationid = ${organisationID}
    RETURNING ${organisationFields}
  `;
  return res.json(requireOrganisation(organisation));
}

export async function patchOrganisationApproval(req, res) {
  if (typeof req.body.approvalStatus !== "boolean") {
    const error = new Error("approvalStatus must be a boolean.");
    error.status = 400;
    throw error;
  }
  const organisationID = readID(req.params.organisationID, "organisationID");
  const [organisation] = await sql`
    UPDATE organisation
    SET approvalstatus = ${req.body.approvalStatus}
    WHERE organisationid = ${organisationID}
    RETURNING ${organisationFields}
  `;
  return res.json(requireOrganisation(organisation));
}

export async function removeOrganisation(req, res) {
  const organisationID = readID(req.params.organisationID, "organisationID");
  const [{ hasListings }] = await sql`
    SELECT EXISTS (
      SELECT 1
      FROM foodlisting
      WHERE organisationid = ${organisationID}
    ) AS "hasListings"
  `;
  if (hasListings) {
    const error = new Error("Cannot delete an organisation while it has food listings.");
    error.status = 409;
    throw error;
  }
  const [organisation] = await sql`
    DELETE FROM organisation
    WHERE organisationid = ${organisationID}
    RETURNING organisationid
  `;
  requireOrganisation(organisation);
  return res.status(204).send();
}
