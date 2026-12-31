import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createTaskRouter } from "../src/routes/taskRoutes.js";

function createTestApp(service) {
  const app = express();
  app.use(express.json());
  app.use("/api/tasks", createTaskRouter({
    authenticate: (req, res, next) => {
      req.user = { id: "owner-123", role: "user" };
      next();
    },
    service,
  }));
  app.use(errorHandler);
  return app;
}

describe("task routes", () => {
  test("creates a task with creator and owner from the token", async () => {
    const service = {
      createTask: jest.fn().mockResolvedValue({ title: "Write tests" }),
    };
    const response = await request(createTestApp(service))
      .post("/api/tasks")
      .send({
        title: "Write tests",
        category: "507f1f77bcf86cd799439011",
        project: "507f1f77bcf86cd799439012",
        priority: "High",
        owner: "attacker",
        creator: "attacker",
      });
    expect(response.status).toBe(400);
    expect(service.createTask).not.toHaveBeenCalled();
  });

  test("rejects invalid task input", async () => {
    const service = { createTask: jest.fn() };
    const response = await request(createTestApp(service))
      .post("/api/tasks")
      .send({ title: "A", category: "category-1", project: "project-1" });
    expect(response.status).toBe(400);
  });

  test("lists tasks for the authenticated owner", async () => {
    const service = { listTasks: jest.fn().mockResolvedValue([]) };
    const response = await request(createTestApp(service)).get("/api/tasks");
    expect(response.status).toBe(200);
    expect(service.listTasks).toHaveBeenCalledWith({
      ownerId: "owner-123",
      query: {},
    });
  });

  test("updates task status", async () => {
    const service = {
      updateTask: jest.fn().mockResolvedValue({ status: "Completed", completedAt: new Date() }),
    };
    const response = await request(createTestApp(service))
      .patch("/api/tasks/task-1")
      .send({ status: "Completed" });
    expect(response.status).toBe(200);
  });

  test("lists tasks by category", async () => {
    const service = { listByCategory: jest.fn().mockResolvedValue([]) };
    const response = await request(createTestApp(service)).get("/api/tasks/category/category-1");
    expect(response.status).toBe(200);
    expect(service.listByCategory).toHaveBeenCalledWith({
      ownerId: "owner-123",
      categoryId: "category-1",
    });
  });

  test("lists tasks by project", async () => {
    const service = { listByProject: jest.fn().mockResolvedValue([]) };
    const response = await request(createTestApp(service)).get("/api/tasks/project/project-1");
    expect(response.status).toBe(200);
    expect(service.listByProject).toHaveBeenCalledWith({
      ownerId: "owner-123",
      projectId: "project-1",
    });
  });

  test("assigns a task through the creator-only endpoint", async () => {
    const service = {
      assignTask: jest.fn().mockResolvedValue({ assignee: "507f1f77bcf86cd799439014" }),
    };
    const response = await request(createTestApp(service))
      .patch("/api/tasks/task-1/assign")
      .send({ assigneeId: "507f1f77bcf86cd799439014" });
    expect(response.status).toBe(200);
    expect(service.assignTask).toHaveBeenCalledWith({
      taskId: "task-1",
      creatorId: "owner-123",
      assigneeId: "507f1f77bcf86cd799439014",
    });
  });

  test("lists tasks assigned to the authenticated user", async () => {
    const service = { listAssignedToMe: jest.fn().mockResolvedValue([]) };
    const response = await request(createTestApp(service)).get("/api/tasks/assigned-to-me");
    expect(response.status).toBe(200);
    expect(service.listAssignedToMe).toHaveBeenCalledWith({ userId: "owner-123" });
  });

  test("passes search, filters, sorting, and pagination to the task service", async () => {
    const service = {
      listTasks: jest.fn().mockResolvedValue({
        tasks: [],
        pagination: { currentPage: 2, pageSize: 5, total: 0 },
      }),
    };
    const response = await request(createTestApp(service))
      .get("/api/tasks")
      .query({
        search: "a.b",
        status: "Pending",
        priority: "High",
        sortBy: "priority",
        sortDirection: "desc",
        page: "2",
        pageSize: "5",
        overdue: "true",
      });
    expect(response.status).toBe(200);
    expect(service.listTasks).toHaveBeenCalledWith({
      ownerId: "owner-123",
      query: expect.objectContaining({
        search: "a.b",
        status: "Pending",
        page: "2",
        pageSize: "5",
      }),
    });
    expect(response.body.pagination).toEqual({
      currentPage: 2,
      pageSize: 5,
      total: 0,
    });
  });

  test("lists tasks created by the authenticated user", async () => {
    const service = { listCreatedByMe: jest.fn().mockResolvedValue([]) };
    const response = await request(createTestApp(service)).get("/api/tasks/created-by-me");
    expect(response.status).toBe(200);
    expect(service.listCreatedByMe).toHaveBeenCalledWith({ userId: "owner-123" });
  });

  test("returns the UTC dashboard for the authenticated user", async () => {
    const service = {
      getDashboard: jest.fn().mockResolvedValue({
        timezone: "UTC",
        total: 4,
        byStatus: { Pending: 1, "In Progress": 1, Completed: 2, Cancelled: 0 },
        overdue: 1,
        dueToday: 1,
        upcoming: 1,
        completion: { completed: 2, withCompletionTimestamp: 2, rate: 50 },
      }),
    };
    const response = await request(createTestApp(service)).get("/api/tasks/dashboard");
    expect(response.status).toBe(200);
    expect(service.getDashboard).toHaveBeenCalledWith({ userId: "owner-123" });
    expect(response.body.dashboard.timezone).toBe("UTC");
  });
});
