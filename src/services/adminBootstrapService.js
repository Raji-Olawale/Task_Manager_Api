import bcrypt from "bcryptjs";
import User from "../models/User.js";

export function createAdminBootstrapService({ UserModel = User, hashPassword } = {}) {
  const hash = hashPassword ?? ((password) => bcrypt.hash(password, 12));

  return async function provisionInitialAdmin({ email, password, displayName = "" }) {
    const normalizedEmail = email.trim().toLowerCase();

    if (password.length < 12) {
      throw new Error("Initial admin password must be at least 12 characters");
    }

    if (await UserModel.findOne({ role: "admin" })) {
      throw new Error("An admin account already exists");
    }

    if (await UserModel.findOne({ email: normalizedEmail })) {
      throw new Error("An account with this email already exists");
    }

    const passwordHash = await hash(password);

    try {
      const user = await UserModel.create({
        email: normalizedEmail,
        displayName,
        passwordHash,
        role: "admin",
      });

      return { id: user._id.toString(), email: user.email, role: user.role };
    } catch (error) {
      if (error.code === 11000) {
        throw new Error("An admin or account with this email already exists");
      }

      throw error;
    }
  };
}

export const provisionInitialAdmin = createAdminBootstrapService();