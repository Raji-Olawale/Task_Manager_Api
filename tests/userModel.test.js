import { describe, expect, test } from "@jest/globals";
import User from "../src/models/User.js";

describe("User model", () => {
  test("normalizes email and applies safe defaults", () => {
    const user = new User({
      email: "  Person@Example.com ",
      passwordHash: "hashed-password",
    });

    expect(user.email).toBe("person@example.com");
    expect(user.role).toBe("user");
    expect(user.isActive).toBe(true);
  });

  test("requires a password hash and valid email", async () => {
    const user = new User({ email: "not-an-email" });

    await expect(user.validate()).rejects.toThrow();
  });

  test("limits roles and hides the password hash from normal queries", async () => {
    const user = new User({
      email: "person@example.com",
      passwordHash: "hashed-password",
      role: "owner",
    });

    await expect(user.validate()).rejects.toThrow();
    expect(User.schema.path("passwordHash").options.select).toBe(false);
  });
});