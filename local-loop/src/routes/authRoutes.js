import express from "express";
import { checkToken, loginjwt, logoutjwt } from "../controllers/authController.js";
import { requireAuthenticated } from "../middlewares/authentication.js";

const router = express.Router();

router.post("/login", loginjwt);
router.post("/logout", logoutjwt);
router.get("/me", requireAuthenticated, checkToken);

export default router;
