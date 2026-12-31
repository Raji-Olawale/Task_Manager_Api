import { Router } from "express";
import { requireAuth } from "../middlewares/requireAuth.js";
import { requireRole } from "../middlewares/requireRole.js";
import { createAdminController } from "../controllers/adminController.js";
import { adminService } from "../services/adminService.js";
import { adminActiveValidator, adminQueryValidator } from "../validators/adminValidator.js";

export function createAdminRouter({
  authenticate = requireAuth,
  authorize = requireRole("admin"),
  service = adminService,
} = {}) {
  const router = Router();
  const controller = createAdminController(service);

  router.use(authenticate, authorize);
  router.get("/users", adminQueryValidator("users"), controller.listUsers);
  router.get("/users/:userId", controller.getUser);
  router.patch("/users/:userId/status", adminActiveValidator, controller.setUserActive);
  router.get("/stats", controller.stats);
  router.get("/tasks", adminQueryValidator("tasks"), controller.listTasks);
  router.get("/invalid-resources", controller.invalidResources);
  router.delete("/invalid-resources/:resourceType/:resourceId", controller.deleteInvalidResource);
  return router;
}

const adminRoutes = createAdminRouter();
export default adminRoutes;
