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

router.post("/register/organisation", postOrganisation);
router.get("/organisations", getOrganisations);
router.patch("/organisations/:organisationID/approval", patchOrganisationApproval);
router.route("/organisations/:organisationID")
  .get(getOrganisation)
  .patch(patchOrganisation)
  .delete(removeOrganisation);

export default router;
