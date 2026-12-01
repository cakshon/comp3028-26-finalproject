import express from "express";
import {
  getUser,
  getUsers,
  patchUser,
  postUser,
  removeUser
} from "../controllers/userController.js";
import authorise from "../middlewares/authentication.js";

const router = express.Router();

router.post("/register/user", postUser);
router.get("/users", authorise(["admin"]), getUsers);
router.route("/users/:userID")
  .get(authorise(["user", "admin"]), getUser)
  .patch(authorise(["user", "admin"]), patchUser)
  .delete(authorise(["admin"]), removeUser);

export default router;
