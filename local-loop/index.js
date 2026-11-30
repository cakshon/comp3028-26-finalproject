import "dotenv/config";
import express from "express";
import userRouter from "./src/routes/userRoutes.js";
import organisationRouter from "./src/routes/organisationRoutes.js";
import { errorHandler } from "./src/middlewares/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/users", userRouter);
app.use("/api/organisations", organisationRouter);

app.get("/", (req, res) => {
  res.send("Server is running.");
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
