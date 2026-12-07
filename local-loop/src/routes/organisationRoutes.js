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
router.get("/organisations", authorise(["admin"]), getOrganisations);
router.patch("/organisations/:organisationID/approval", authorise(["admin"]), patchOrganisationApproval);
router.route("/organisations/:organisationID")
  .get(authorise(["organisation", "admin"]), getOrganisation)
  .patch(authorise(["organisation", "admin"]), patchOrganisation)
  .delete(authorise(["admin"]), removeOrganisation);

export default router;
