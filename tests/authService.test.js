import bcrypt from "bcryptjs";
import { describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import { createLoginService, createPasswordChangeService, createRegistrationService } from "../src/services/authService.js";

describe("registration service", () => {
  test("stores a password hash and returns only safe user fields", async () => {
    const UserModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (fields) => ({
        _id: { toString: () => "user-123" },
        email: fields.email,
        role: "user",
      })),
    };
    const registerUser = createRegistrationService({ UserModel });

    const result = await registerUser({
      email: " Person@Example.com ",
      password: "secure-pass-123",
      role: "admin",
    });

    const [storedFields] = UserModel.create.mock.calls[0];
    expect(storedFields.email).toBe("person@example.com");
    expect(await bcrypt.compare("secure-pass-123", storedFields.passwordHash)).toBe(true);
    expect(storedFields.role).toBeUndefined();
    expect(result).toEqual({ id: "user-123", email: "person@example.com", role: "user" });
  });

  test("rejects an email that already exists", async () => {
    const UserModel = {
      findOne: jest.fn().mockResolvedValue({ email: "person@example.com" }),
      create: jest.fn(),
    };
    const registerUser = createRegistrationService({ UserModel });

    await expect(registerUser({ email: "person@example.com", password: "secure-pass-123" }))
      .rejects.toMatchObject({ statusCode: 409 });
    expect(UserModel.create).not.toHaveBeenCalled();
  });

  test("maps a concurrent duplicate-key error to conflict", async () => {
    const UserModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue({ code: 11000 }),
    };
    const registerUser = createRegistrationService({
      UserModel,
      hashPassword: jest.fn().mockResolvedValue("hashed-value"),
    });

    await expect(registerUser({ email: "person@example.com", password: "secure-pass-123" }))
      .rejects.toMatchObject({ statusCode: 409 });
  });

  test("logs in active users and returns a signed token without the hash", async () => {
    const user = {
      _id: { toString: () => "user-123" },
      email: "person@example.com",
      role: "user",
      isActive: true,
      passwordHash: "stored-hash",
    };
    const select = jest.fn().mockResolvedValue(user);
    const UserModel = { findOne: jest.fn().mockReturnValue({ select }) };
    const loginUser = createLoginService({
      UserModel,
      comparePassword: jest.fn().mockResolvedValue(true),
      jwtSecret: "unit-test-secret",
    });

    const result = await loginUser({ email: " Person@Example.com ", password: "secure-pass-123" });
    const decoded = jwt.verify(result.token, "unit-test-secret");

    expect(UserModel.findOne).toHaveBeenCalledWith({ email: "person@example.com" });
    expect(select).toHaveBeenCalledWith("+passwordHash");
    expect(decoded).toMatchObject({ sub: "user-123", role: "user", iss: "task-manager-api" });
    expect(result.user).toEqual({ id: "user-123", email: "person@example.com", role: "user" });
    expect(JSON.stringify(result)).not.toContain("stored-hash");
  });

  test("changes the password and increments token version", async () => {
    const user = {
      _id: { toString: () => "user-123" },
      email: "person@example.com",
      role: "user",
      isActive: true,
      passwordHash: "old-hash",
      tokenVersion: 2,
      save: jest.fn(),
    };
    const UserModel = { findById: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue(user) }) };
    const changePassword = createPasswordChangeService({
      UserModel,
      comparePassword: jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
      hashPassword: jest.fn().mockResolvedValue("new-hash"),
    });

    const result = await changePassword({
      userId: "user-123",
      currentPassword: "old-password",
      newPassword: "new-password",
    });

    expect(user.passwordHash).toBe("new-hash");
    expect(user.tokenVersion).toBe(3);
    expect(user.save).toHaveBeenCalled();
    expect(result).toEqual({ id: "user-123", email: "person@example.com", role: "user" });
    expect(JSON.stringify(result)).not.toContain("new-hash");
  });

  test("does not change password when current password is wrong", async () => {
    const user = { isActive: true, passwordHash: "old-hash", save: jest.fn() };
    const UserModel = { findById: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue(user) }) };
    const hashPassword = jest.fn();
    const changePassword = createPasswordChangeService({
      UserModel,
      comparePassword: jest.fn().mockResolvedValue(false),
      hashPassword,
    });

    await expect(changePassword({ userId: "user-123", currentPassword: "wrong", newPassword: "new-password" }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(hashPassword).not.toHaveBeenCalled();
    expect(user.save).not.toHaveBeenCalled();
  });

  test("rejects inactive users without comparing passwords", async () => {
    const user = { isActive: false, passwordHash: "stored-hash" };
    const comparePassword = jest.fn();
    const UserModel = { findOne: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue(user) }) };
    const loginUser = createLoginService({ UserModel, comparePassword, jwtSecret: "unit-test-secret" });

    await expect(loginUser({ email: "person@example.com", password: "secure-pass-123" }))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password" });
    expect(comparePassword).not.toHaveBeenCalled();
  });

  test("uses the same generic error for unknown users and wrong passwords", async () => {
    const UserModel = { findOne: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue(null) }) };
    const loginUser = createLoginService({ UserModel, jwtSecret: "unit-test-secret" });

    await expect(loginUser({ email: "unknown@example.com", password: "secure-pass-123" }))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password" });
  });
});