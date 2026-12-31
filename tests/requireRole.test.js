import express from "express";
import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { requireRole } from "../src/middlewares/requireRole.js";

function createTestApp(user) {
  const app = express();
  app.use((req, res, next) => {
    req.user = user;
    next();
  });
  app.get("/admin", requireRole("admin"), (req, res) => res.sendStatus(204));
  app.use(errorHandler);
  return app;
}

describe("requireRole middleware", () => {
  test("allows an admin", async () => {
    const response = await request(createTestApp({ id: "admin-1", role: "admin" })).get("/admin");

    expect(response.status).toBe(204);
  });

  test("forbids a normal user", async () => {
    const response = await request(createTestApp({ id: "user-1", role: "user" })).get("/admin");

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("You do not have permission to access this resource");
  });

  test("rejects requests without an authenticated user", async () => {
    const response = await request(createTestApp(undefined)).get("/admin");

    expect(response.status).toBe(401);
  });
});