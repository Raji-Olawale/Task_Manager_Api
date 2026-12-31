import { Router } from "express";
import { createAuthController, createLoginController, createPasswordChangeController, createProfileUpdateController, currentUserController } from "../controllers/authController.js";
import { loginValidator } from "../validators/loginValidator.js";
import { profileUpdateValidator } from "../validators/profileValidator.js";
import { passwordChangeValidator } from "../validators/passwordChangeValidator.js";
import { registrationValidator } from "../validators/registrationValidator.js";
import { changePassword, loginUser, registerUser } from "../services/authService.js";
import { requireAuth } from "../middlewares/requireAuth.js";
import { updateProfile } from "../services/profileService.js";
import { authRateLimiter } from "../middlewares/authRateLimiter.js";

export function createAuthRouter(register = registerUser, login = loginUser, authenticate = requireAuth, update = updateProfile, change = changePassword, limitAuth = authRateLimiter) {
  const router = Router();
  router.post("/register", limitAuth, registrationValidator, createAuthController(register));
  router.post("/login", limitAuth, loginValidator, createLoginController(login));
  router.get("/me", authenticate, currentUserController);
  router.patch("/me", authenticate, profileUpdateValidator, createProfileUpdateController(update));
  router.patch("/me/password", limitAuth, authenticate, passwordChangeValidator, createPasswordChangeController(change));
  return router;
}

const authRoutes = createAuthRouter();

export default authRoutes;