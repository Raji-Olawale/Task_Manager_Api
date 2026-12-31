import { loginUser, registerUser } from "../services/authService.js";
import { updateProfile } from "../services/profileService.js";
import { changePassword } from "../services/authService.js";

export function createAuthController(register = registerUser) {
  return async function registerController(req, res) {
    const user = await register(req.body);
    res.status(201).json({ user });
  };
}

export function createLoginController(login = loginUser) {
  return async function loginController(req, res) {
    const result = await login(req.body);
    res.status(200).json(result);
  };
}

export function currentUserController(req, res) {
  res.status(200).json({ user: req.user });
}

export function createProfileUpdateController(update = updateProfile) {
  return async function profileUpdateController(req, res) {
    const user = await update({ userId: req.user.id, displayName: req.body.displayName });
    res.status(200).json({ user });
  };
}

export function createPasswordChangeController(change = changePassword) {
  return async function passwordChangeController(req, res) {
    const user = await change({
      userId: req.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    res.status(200).json({ message: "Password changed", user });
  };
}