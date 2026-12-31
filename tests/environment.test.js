import { describe, expect, test } from "@jest/globals";
import { validateEnvironment } from "../src/config/environment.js";

describe("environment validation", () => {
  test("requires the database URI and JWT secret", () => {
    expect(() => validateEnvironment({})).toThrow("MONGODB_URI, JWT_SECRET");
  });

  test("rejects a short JWT secret", () => {
    expect(() => validateEnvironment({ MONGODB_URI: "mongodb://test", JWT_SECRET: "too-short" }))
      .toThrow("JWT_SECRET must be at least 32 characters");
  });

  test("validates and returns the configured port", () => {
    expect(validateEnvironment({
      MONGODB_URI: "mongodb://test",
      JWT_SECRET: "a-test-secret-longer-than-thirty-two-characters",
      PORT: "5100",
    })).toEqual({ port: 5100 });
  });

  test("rejects an invalid port", () => {
    expect(() => validateEnvironment({
      MONGODB_URI: "mongodb://test",
      JWT_SECRET: "a-test-secret-longer-than-thirty-two-characters",
      PORT: "70000",
    })).toThrow("PORT must be a whole number");
  });
});