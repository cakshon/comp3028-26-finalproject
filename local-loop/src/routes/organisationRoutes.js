import express from "express";
import {
  getOrganisation,
  getOrganisations,
  patchOrganisation,
  patchOrganisationApproval,
  postOrganisation,
  removeOrganisation
} from "../controllers/organisationController.js";
import authorise from "../middlewares/authentication.js";

const router = express.Router();

router.post("/register/organisation", postOrganisation);
router.get("/organisations", getOrganisations);
router.patch("/organisations/:organisationID/approval", authorise(["admin"]), patchOrganisationApproval);
router.route("/organisations/:organisationID")
  .get(getOrganisation)
  .patch(patchOrganisation)
  .delete(removeOrganisation);

export default router;
