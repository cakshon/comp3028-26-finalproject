import "dotenv/config";
import express from "express";
import userRouter from "./src/routes/userRoutes.js";
import organisationRouter from "./src/routes/organisationRoutes.js";
import { errorHandler } from "./src/middlewares/errorHandler.js";
import app from './src/app.js';

const exp = express();
const PORT = process.env.PORT || 3000;

exp.use(express.json());
exp.use(express.urlencoded({ extended: true }));
exp.use("/api/users", userRouter);
exp.use("/api/organisations", organisationRouter);

exp.get("/", (req, res) => {
  res.send("Server is running.");
});

exp.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});