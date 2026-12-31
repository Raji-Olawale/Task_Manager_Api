import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "@jest/globals";
import User from "../src/models/User.js";
import { registerUser } from "../src/services/authService.js";
import { getTestDatabaseUri } from "../src/config/testDatabase.js";

const testUri = process.env.MONGODB_TEST_URI;
const integrationSuite = testUri ? describe : describe.skip;

integrationSuite("registration MongoDB integration", () => {
  beforeAll(async () => {
    await mongoose.connect(getTestDatabaseUri(testUri));
    await User.init();
  });

  afterEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test("persists a normalized user with a bcrypt hash and default role", async () => {
    const result = await registerUser({ email: " Person@Example.com ", password: "secure-pass-123" });
    const savedUser = await User.findById(result.id).select("+passwordHash");

    expect(result).toEqual({ id: savedUser.id, email: "person@example.com", role: "user" });
    expect(await bcrypt.compare("secure-pass-123", savedUser.passwordHash)).toBe(true);
    expect(JSON.stringify(result)).not.toContain(savedUser.passwordHash);
  });

  test("enforces unique email during concurrent registration attempts", async () => {
    const results = await Promise.allSettled([
      registerUser({ email: "same@example.com", password: "secure-pass-123" }),
      registerUser({ email: "same@example.com", password: "secure-pass-456" }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(await User.countDocuments({ email: "same@example.com" })).toBe(1);
  });
});