import { Router } from "express";
import { requireAuth } from "../middlewares/requireAuth.js";
import { categoryValidator } from "../validators/categoryValidator.js";
import { createCategoryController } from "../controllers/categoryController.js";
import { categoryService } from "../services/categoryService.js";

export function createCategoryRouter({
  authenticate = requireAuth,
  service = categoryService,
} = {}) {
  const router = Router();
  const controller = createCategoryController(service);

  router.use(authenticate);
  router.get("/", controller.list);
  router.post("/", categoryValidator, controller.create);
  router.patch("/:categoryId", categoryValidator, controller.update);
  router.delete("/:categoryId", controller.remove);
  return router;
}

const categoryRoutes = createCategoryRouter();
export default categoryRoutes;