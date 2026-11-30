import sql from "../models/db.js";
import { readEmail, readID, readName, rejectUnknownFields } from "../middlewares/validation.js";

const organisationFields = sql`organisationid AS "organisationID", organisationname AS "organisationName", contactemail AS "contactEmail", CASE WHEN approvalstatus = B'1' THEN TRUE ELSE FALSE END AS "approvalStatus"`;

function requireOrganisation(organisation) {
  if (!organisation) {
    const error = new Error("Organisation not found.");
    error.status = 404;
    throw error;
  }
  return organisation;
}

export async function postOrganisation(req, res) {
  const organisationID = readID(req.body.organisationID, "organisationID");
  const organisationName = readName(req.body.organisationName, "organisationName");
  const contactEmail = readEmail(req.body.contactEmail, "contactEmail");
  const [organisation] = await sql`
    INSERT INTO organisation (organisationid, organisationname, contactemail)
    VALUES (${organisationID}, ${organisationName}, ${contactEmail})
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
    SET approvalstatus = CASE WHEN ${req.body.approvalStatus} THEN B'1' ELSE B'0' END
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
