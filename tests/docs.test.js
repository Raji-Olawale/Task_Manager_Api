import express from "express";
import request from "supertest";
import { describe, expect, test } from "@jest/globals";
import app from "../src/app.js";

describe("API documentation", () => {
  test("serves the Swagger UI", async () => {
    const response = await request(app).get("/api/docs/");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
  });

  test("serves a valid OpenAPI 3 document", async () => {
    const response = await request(app).get("/api/docs/openapi.json");
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.components.securitySchemes.bearerAuth.scheme).toBe("bearer");
  });

  test("documents core route groups and task enums", async () => {
    const response = await request(app).get("/api/docs/openapi.json");
    expect(response.body.paths).toHaveProperty("/api/auth/login");
    expect(response.body.paths).toHaveProperty("/api/categories");
    expect(response.body.paths).toHaveProperty("/api/projects");
    expect(response.body.paths).toHaveProperty("/api/tasks");
    expect(response.body.paths).toHaveProperty("/api/admin/users");
    expect(response.body.components.schemas.Task.properties.status.enum).toEqual([
      "Pending",
      "In Progress",
      "Completed",
      "Cancelled",
    ]);
  });
});
