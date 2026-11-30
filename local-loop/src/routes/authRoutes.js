import express from "express";
import {
  checkToken,
  loginjwt,
  loginOrganisation,
  logoutjwt
} from "../controllers/authController.js";
import { requireAnyAuthenticated } from "../middlewares/authentication.js";

const router = express.Router();

router.post("/login", loginjwt);
router.post("/organisation/login", loginOrganisation);
router.post("/logout", logoutjwt);
router.get("/me", requireAnyAuthenticated, checkToken);

export default router;
