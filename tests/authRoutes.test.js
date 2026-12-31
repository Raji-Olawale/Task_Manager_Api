import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createAuthRouter } from "../src/routes/authRoutes.js";

function createTestApp(register, login = jest.fn(), authenticate = (req, res, next) => {
  req.user = { id: "user-123", email: "person@example.com", role: "user" };
  next();
}, update = jest.fn().mockResolvedValue({
  id: "user-123",
  email: "person@example.com",
  role: "user",
  displayName: "Person",
}), change = jest.fn().mockResolvedValue({ id: "user-123", email: "person@example.com", role: "user" })) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(register, login, authenticate, update, change));
  app.use(errorHandler);
  return app;
}

describe("POST /api/auth/register", () => {
  test("returns 201 with a safe user object", async () => {
    const register = jest.fn().mockResolvedValue({
      id: "user-123",
      email: "person@example.com",
      role: "user",
    });
    const response = await request(createTestApp(register))
      .post("/api/auth/register")
      .send({ email: "person@example.com", password: "secure-pass-123" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: { id: "user-123", email: "person@example.com", role: "user" },
    });
    expect(register).toHaveBeenCalledWith({ email: "person@example.com", password: "secure-pass-123" });
  });

  test("rejects client-supplied roles before calling the service", async () => {
    const register = jest.fn();
    const response = await request(createTestApp(register))
      .post("/api/auth/register")
      .send({ email: "person@example.com", password: "secure-pass-123", role: "admin" });

    expect(response.status).toBe(400);
    expect(register).not.toHaveBeenCalled();
  });

  test("returns the login token and safe user fields", async () => {
    const login = jest.fn().mockResolvedValue({
      token: "signed-token",
      user: { id: "user-123", email: "person@example.com", role: "user" },
    });
    const response = await request(createTestApp(jest.fn(), login))
      .post("/api/auth/login")
      .send({ email: "person@example.com", password: "password" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      token: "signed-token",
      user: { id: "user-123", email: "person@example.com", role: "user" },
    });
    expect(login).toHaveBeenCalledWith({ email: "person@example.com", password: "password" });
  });

  test("rejects unexpected login fields", async () => {
    const login = jest.fn();
    const response = await request(createTestApp(jest.fn(), login))
      .post("/api/auth/login")
      .send({ email: "person@example.com", password: "password", role: "admin" });

    expect(response.status).toBe(400);
    expect(login).not.toHaveBeenCalled();
  });

  test("returns the authenticated user's safe profile", async () => {
    const response = await request(createTestApp(jest.fn()))
      .get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { id: "user-123", email: "person@example.com", role: "user" },
    });
  });

  test("updates only the authenticated user's display name", async () => {
    const update = jest.fn().mockResolvedValue({
      id: "user-123",
      email: "person@example.com",
      role: "user",
      displayName: "Person",
    });
    const response = await request(createTestApp(jest.fn(), jest.fn(), undefined, update))
      .patch("/api/auth/me")
      .send({ displayName: " Person " });

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ userId: "user-123", displayName: "Person" });
    expect(response.body.user.displayName).toBe("Person");
  });

  test("rejects profile fields that could change role or email", async () => {
    const update = jest.fn();
    const response = await request(createTestApp(jest.fn(), jest.fn(), undefined, update))
      .patch("/api/auth/me")
      .send({ role: "admin", email: "attacker@example.com" });

    expect(response.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  test("changes the password for the authenticated account", async () => {
    const change = jest.fn().mockResolvedValue({ id: "user-123", email: "person@example.com", role: "user" });
    const response = await request(createTestApp(jest.fn(), jest.fn(), undefined, undefined, change))
      .patch("/api/auth/me/password")
      .send({ currentPassword: "old-password", newPassword: "new-password" });

    expect(response.status).toBe(200);
    expect(change).toHaveBeenCalledWith({
      userId: "user-123",
      currentPassword: "old-password",
      newPassword: "new-password",
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
  });
});