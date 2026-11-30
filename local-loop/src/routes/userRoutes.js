import express from "express";
import {
  getUser,
  getUsers,
  patchUser,
  postUser,
  removeUser
} from "../controllers/userController.js";

const router = express.Router();

router.post("/register/user", postUser);
router.get("/users", getUsers);
router.route("/users/:userID")
  .get(getUser)
  .patch(patchUser)
  .delete(removeUser);

export default router;
