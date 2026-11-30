import express from "express";
import {
  getOrganisation,
  getOrganisations,
  patchOrganisation,
  patchOrganisationApproval,
  postOrganisation,
  removeOrganisation
} from "../controllers/organisationController.js";

const router = express.Router();

router.route("/")
  .post(postOrganisation)
  .get(getOrganisations);
router.patch("/:organisationID/approval", patchOrganisationApproval);
router.route("/:organisationID")
  .get(getOrganisation)
  .patch(patchOrganisation)
  .delete(removeOrganisation);

export default router;
