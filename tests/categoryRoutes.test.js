import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createCategoryRouter } from "../src/routes/categoryRoutes.js";

function createTestApp(service) {
  const app = express();
  app.use(express.json());
  app.use("/api/categories", createCategoryRouter({
    authenticate: (req, res, next) => {
      req.user = { id: "user-123", role: "user" };
      next();
    },
    service,
  }));
  app.use(errorHandler);
  return app;
}

describe("category routes", () => {
  test("lists system and owned categories for the authenticated user", async () => {
    const service = {
      listCategories: jest.fn().mockResolvedValue([
        { id: "system-1", name: "work", isSystem: true },
        { id: "custom-1", name: "vephla", isSystem: false },
      ]),
    };
    const response = await request(createTestApp(service)).get("/api/categories");
    expect(response.status).toBe(200);
    expect(service.listCategories).toHaveBeenCalledWith({ userId: "user-123" });
  });

  test("creates a category for the authenticated user", async () => {
    const service = {
      createCategory: jest.fn().mockResolvedValue({
        _id: { toString: () => "category-1" },
        name: "vephla",
        owner: "user-123",
        isSystem: false,
      }),
    };
    const response = await request(createTestApp(service))
      .post("/api/categories")
      .send({ name: "  Vephla  " });
    expect(response.status).toBe(201);
    expect(service.createCategory).toHaveBeenCalledWith({
      userId: "user-123",
      name: "Vephla",
    });
  });

  test("rejects unexpected category fields", async () => {
    const service = { createCategory: jest.fn() };
    const response = await request(createTestApp(service))
      .post("/api/categories")
      .send({ name: "Work", owner: "attacker" });
    expect(response.status).toBe(400);
    expect(service.createCategory).not.toHaveBeenCalled();
  });

  test("updates only a custom category owned by the caller", async () => {
    const service = {
      updateCategory: jest.fn().mockResolvedValue({
        _id: { toString: () => "category-1" },
        name: "school",
      }),
    };
    const response = await request(createTestApp(service))
      .patch("/api/categories/category-1")
      .send({ name: "School" });
    expect(response.status).toBe(200);
    expect(service.updateCategory).toHaveBeenCalledWith({
      categoryId: "category-1",
      userId: "user-123",
      name: "School",
    });
  });

  test("blocks category deletion when tasks reference it", async () => {
    const blocked = new Error("Category cannot be deleted because tasks use it");
    blocked.statusCode = 409;
    const service = { deleteCategory: jest.fn().mockRejectedValue(blocked) };
    const response = await request(createTestApp(service)).delete("/api/categories/category-1");
    expect(response.status).toBe(409);
    expect(response.body.error).toContain("tasks use it");
  });
});