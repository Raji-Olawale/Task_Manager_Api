import { describe, expect, jest, test } from "@jest/globals";
import { createAdminBootstrapService } from "../src/services/adminBootstrapService.js";

describe("initial admin bootstrap", () => {
  test("creates an admin without accepting public role input", async () => {
    const UserModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (fields) => ({
        _id: { toString: () => "admin-123" },
        email: fields.email,
        role: fields.role,
      })),
    };
    const provisionAdmin = createAdminBootstrapService({
      UserModel,
      hashPassword: jest.fn().mockResolvedValue("hashed-admin-password"),
    });

    const result = await provisionAdmin({ email: " Admin@Example.com ", password: "very-secure-password" });
    const [storedFields] = UserModel.create.mock.calls[0];

    expect(storedFields.email).toBe("admin@example.com");
    expect(storedFields.role).toBe("admin");
    expect(storedFields.passwordHash).toBe("hashed-admin-password");
    expect(result).toEqual({ id: "admin-123", email: "admin@example.com", role: "admin" });
  });

  test("refuses to create a second initial admin", async () => {
    const UserModel = {
      findOne: jest.fn().mockResolvedValue({ role: "admin" }),
      create: jest.fn(),
    };
    const provisionAdmin = createAdminBootstrapService({ UserModel });

    await expect(provisionAdmin({ email: "admin@example.com", password: "very-secure-password" }))
      .rejects.toThrow("An admin account already exists");
    expect(UserModel.create).not.toHaveBeenCalled();
  });

  test("rejects a weak initial admin password", async () => {
    const UserModel = { findOne: jest.fn(), create: jest.fn() };
    const provisionAdmin = createAdminBootstrapService({ UserModel });

    await expect(provisionAdmin({ email: "admin@example.com", password: "short" }))
      .rejects.toThrow("at least 12 characters");
    expect(UserModel.findOne).not.toHaveBeenCalled();
  });
});