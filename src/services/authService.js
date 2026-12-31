import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const SALT_ROUNDS = 12;

function duplicateEmailError() {
  const error = new Error("An account with this email already exists");
  error.statusCode = 409;
  return error;
}

export function createRegistrationService({ UserModel = User, hashPassword } = {}) {
  const hash = hashPassword ?? ((password) => bcrypt.hash(password, SALT_ROUNDS));

  return async function registerUser({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await UserModel.findOne({ email: normalizedEmail });

    if (existingUser) {
      throw duplicateEmailError();
    }

    const passwordHash = await hash(password);

    try {
      const user = await UserModel.create({ email: normalizedEmail, passwordHash });
      return {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
      };
    } catch (error) {
      if (error.code === 11000) {
        throw duplicateEmailError();
      }

      throw error;
    }
  };
}

export const registerUser = createRegistrationService();

function invalidCredentialsError() {
  const error = new Error("Invalid email or password");
  error.statusCode = 401;
  return error;
}

export function createLoginService({ UserModel = User, comparePassword, jwtSecret } = {}) {
  const compare = comparePassword ?? bcrypt.compare;

  return async function loginUser({ email, password }) {
    const secret = jwtSecret ?? process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET is not configured");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalizedEmail }).select("+passwordHash");

    if (!user || !user.isActive) {
      throw invalidCredentialsError();
    }

    const passwordMatches = await compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw invalidCredentialsError();
    }

    const token = jwt.sign(
      { sub: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion ?? 0 },
      secret,
      { expiresIn: "1h", issuer: "task-manager-api" },
    );

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
      },
    };
  };
}

export const loginUser = createLoginService();

export function createPasswordChangeService({ UserModel = User, comparePassword, hashPassword } = {}) {
  const compare = comparePassword ?? bcrypt.compare;
  const hash = hashPassword ?? ((password) => bcrypt.hash(password, SALT_ROUNDS));

  return async function changePassword({ userId, currentPassword, newPassword }) {
    const user = await UserModel.findById(userId).select("+passwordHash");
    if (!user || !user.isActive) {
      const error = new Error("Authentication required");
      error.statusCode = 401;
      throw error;
    }

    if (!(await compare(currentPassword, user.passwordHash))) {
      const error = new Error("Current password is incorrect");
      error.statusCode = 400;
      throw error;
    }

    if (await compare(newPassword, user.passwordHash)) {
      const error = new Error("New password must be different");
      error.statusCode = 400;
      throw error;
    }

    user.passwordHash = await hash(newPassword);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    return {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    };
  };
}

export const changePassword = createPasswordChangeService();