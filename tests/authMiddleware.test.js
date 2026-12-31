import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createRequireAuth } from "../src/middlewares/requireAuth.js";

const testSecret = "middleware-test-secret";

function createTestApp({ user, token, userModel } = {}) {
  const app = express();
  const UserModel = userModel ?? {
    findById: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue(user) }),
  };

  app.get("/private", createRequireAuth({ UserModel, jwtSecret: testSecret }), (req, res) => {
    res.json({ user: req.user });
  });
  app.use(errorHandler);

  return { app, token };
}

function signTestToken(overrides = {}) {
  return jwt.sign(
    { sub: "user-123", role: "admin", ...overrides },
    testSecret,
    { expiresIn: "1h", issuer: "task-manager-api" },
  );
}

describe("requireAuth middleware", () => {
  test("rejects requests without a bearer token", async () => {
    const { app } = createTestApp({ user: null });
    const response = await request(app).get("/private");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  test("loads active user and trusts the current database role", async () => {
    const user = {
      _id: { toString: () => "user-123" },
      email: "person@example.com",
      role: "user",
      isActive: true,
      tokenVersion: 0,
    };
    const token = signTestToken({ role: "admin" });
    const { app } = createTestApp({ user });
    const response = await request(app).get("/private").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: "user-123", email: "person@example.com", role: "user" });
  });

  test("rejects a valid old token when the account is deactivated", async () => {
    const user = { isActive: false };
    const token = signTestToken();
    const { app } = createTestApp({ user });
    const response = await request(app).get("/private").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  test("rejects a token after the user's token version changes", async () => {
    const user = { isActive: true, tokenVersion: 2 };
    const token = signTestToken({ tokenVersion: 1 });
    const { app } = createTestApp({ user });
    const response = await request(app).get("/private").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  test("rejects a token signed by a different secret", async () => {
    const token = jwt.sign({ sub: "user-123" }, "wrong-secret", { issuer: "task-manager-api" });
    const { app } = createTestApp({ user: null });
    const response = await request(app).get("/private").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });
});