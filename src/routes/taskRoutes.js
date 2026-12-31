import { Router } from "express";
import { requireAuth } from "../middlewares/requireAuth.js";
import { createTaskValidator, updateTaskValidator, assignmentValidator } from "../validators/taskValidator.js";
import { createTaskController } from "../controllers/taskController.js";
import { taskService } from "../services/taskService.js";

export function createTaskRouter({
  authenticate = requireAuth,
  service = taskService,
} = {}) {
  const router = Router();
  const controller = createTaskController(service);

  router.use(authenticate);
  router.get("/", controller.list);
  router.get("/assigned-to-me", controller.assignedToMe);
  router.get("/created-by-me", controller.createdByMe);
  router.get("/dashboard", controller.dashboard);
  router.post("/", createTaskValidator, controller.create);
  router.get("/category/:categoryId", controller.byCategory);
  router.get("/project/:projectId", controller.byProject);
  router.get("/:taskId", controller.get);
  router.patch("/:taskId/assign", assignmentValidator, controller.assign);
  router.patch("/:taskId", updateTaskValidator, controller.update);
  router.delete("/:taskId", controller.remove);
  return router;
}

const taskRoutes = createTaskRouter();
export default taskRoutes;
