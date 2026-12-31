import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createAdminRouter } from "../src/routes/adminRoutes.js";

function createTestApp(service, role = "admin") {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", createAdminRouter({
    authenticate: (req, res, next) => {
      req.user = { id: "admin-123", role };
      next();
    },
    service,
  }));
  app.use(errorHandler);
  return app;
}

describe("admin routes", () => {
  test("blocks regular users from admin routes", async () => {
    const service = { listUsers: jest.fn() };
    const response = await request(createTestApp(service, "user")).get("/api/admin/users");
    expect(response.status).toBe(403);
    expect(service.listUsers).not.toHaveBeenCalled();
  });

  test("lists users", async () => {
    const service = {
      listUsers: jest.fn().mockResolvedValue({
        users: [{ email: "person@example.com" }],
        pagination: { currentPage: 1, pageSize: 20, total: 1 },
      }),
    };
    const response = await request(createTestApp(service)).get("/api/admin/users?page=1");
    expect(response.status).toBe(200);
    expect(service.listUsers).toHaveBeenCalledWith({ query: { page: "1" } });
  });

  test("rejects unsupported admin task filters", async () => {
    const service = { listTasks: jest.fn() };
    const response = await request(createTestApp(service))
      .get("/api/admin/tasks?status=unknown");
    expect(response.status).toBe(400);
    expect(service.listTasks).not.toHaveBeenCalled();
  });

  test("views a user by ID", async () => {
    const service = { getUser: jest.fn().mockResolvedValue({ email: "person@example.com" }) };
    const response = await request(createTestApp(service)).get("/api/admin/users/user-1");
    expect(response.status).toBe(200);
    expect(service.getUser).toHaveBeenCalledWith({ userId: "user-1" });
  });

  test("validates the account activation input", async () => {
    const service = { setUserActive: jest.fn() };
    const response = await request(createTestApp(service))
      .patch("/api/admin/users/user-1/status")
      .send({ isActive: "false", role: "admin" });
    expect(response.status).toBe(400);
    expect(service.setUserActive).not.toHaveBeenCalled();
  });

  test("provides platform stats and task view", async () => {
    const service = {
      getPlatformStats: jest.fn().mockResolvedValue({ tasks: { total: 4 } }),
      listTasks: jest.fn().mockResolvedValue({ tasks: [], pagination: { total: 0 } }),
    };
    const app = createTestApp(service);
    const stats = await request(app).get("/api/admin/stats");
    const tasks = await request(app).get("/api/admin/tasks?status=Pending");
    expect(stats.status).toBe(200);
    expect(tasks.status).toBe(200);
    expect(service.getPlatformStats).toHaveBeenCalled();
    expect(service.listTasks).toHaveBeenCalledWith({ query: { status: "Pending" } });
  });

  test("lists and removes invalid resources", async () => {
    const service = {
      listInvalidResources: jest.fn().mockResolvedValue({ tasks: [], categories: [], projects: [] }),
      deleteInvalidResource: jest.fn().mockResolvedValue({ deleted: true }),
    };
    const app = createTestApp(service);
    const list = await request(app).get("/api/admin/invalid-resources");
    const remove = await request(app).delete("/api/admin/invalid-resources/task/task-1");
    expect(list.status).toBe(200);
    expect(remove.status).toBe(200);
    expect(service.deleteInvalidResource).toHaveBeenCalledWith({
      resourceType: "task",
      resourceId: "task-1",
    });
  });
});
