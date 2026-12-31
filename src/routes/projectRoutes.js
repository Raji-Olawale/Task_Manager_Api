import { Router } from "express";
import { requireAuth } from "../middlewares/requireAuth.js";
import { projectValidator, projectUpdateValidator } from "../validators/projectValidator.js";
import { createProjectController } from "../controllers/projectController.js";
import { projectService } from "../services/projectService.js";

export function createProjectRouter({
  authenticate = requireAuth,
  service = projectService,
} = {}) {
  const router = Router();
  const controller = createProjectController(service);

  router.use(authenticate);
  router.get("/", controller.list);
  router.post("/", projectValidator, controller.create);
  router.get("/:projectId", controller.get);
  router.patch("/:projectId", projectUpdateValidator, controller.update);
  router.delete("/:projectId", controller.remove);
  return router;
}

const projectRoutes = createProjectRouter();
export default projectRoutes;
