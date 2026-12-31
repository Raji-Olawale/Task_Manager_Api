import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createCorsOptions } from "./config/security.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import swaggerUi from "swagger-ui-express";
import fs from "node:fs";

const openapiDocument = JSON.parse(
  fs.readFileSync(new URL("./docs/openapi.json", import.meta.url), "utf8"),
);

const app = express();

app.use(helmet());
app.use(cors(createCorsOptions()));
app.use(express.json()); // lets us read JSON sent to us

app.get("/api/docs/openapi.json", (req, res) => res.status(200).json(openapiDocument));
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapiDocument, {
  customSiteTitle: "Project 300 Task Manager API",
}));

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/admin", adminRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;