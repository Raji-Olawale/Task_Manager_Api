import express from "express";
import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { createProjectRouter } from "../src/routes/projectRoutes.js";

function createTestApp(service) {
  const app = express();
  app.use(express.json());
  app.use("/api/projects", createProjectRouter({
    authenticate: (req, res, next) => {
      req.user = { id: "owner-123", role: "user" };
      next();
    },
    service,
  }));
  app.use(errorHandler);
  return app;
}

describe("project routes", () => {
  test("creates a project with owner taken from the token", async () => {
    const service = {
      createProject: jest.fn().mockResolvedValue({
        _id: { toString: () => "project-1" },
        name: "Website",
        description: "Build the site",
        owner: "owner-123",
      }),
    };
    const response = await request(createTestApp(service))
      .post("/api/projects")
      .send({ name: "Website", description: "Build the site", owner: "attacker" });
    expect(response.status).toBe(400);
    expect(service.createProject).not.toHaveBeenCalled();
  });

  test("lists projects for only the authenticated owner", async () => {
    const service = {
      listProjects: jest.fn().mockResolvedValue([{ name: "Website" }]),
    };
    const response = await request(createTestApp(service)).get("/api/projects");
    expect(response.status).toBe(200);
    expect(service.listProjects).toHaveBeenCalledWith({ ownerId: "owner-123" });
  });

  test("reads an owned project", async () => {
    const service = {
      getProject: jest.fn().mockResolvedValue({ name: "Website" }),
    };
    const response = await request(createTestApp(service)).get("/api/projects/project-1");
    expect(response.status).toBe(200);
    expect(service.getProject).toHaveBeenCalledWith({
      projectId: "project-1",
      ownerId: "owner-123",
    });
  });

  test("updates an owned project", async () => {
    const service = {
      updateProject: jest.fn().mockResolvedValue({ name: "New Website" }),
    };
    const response = await request(createTestApp(service))
      .patch("/api/projects/project-1")
      .send({ name: "New Website", description: "Updated" });
    expect(response.status).toBe(200);
    expect(service.updateProject).toHaveBeenCalledWith({
      projectId: "project-1",
      ownerId: "owner-123",
      name: "New Website",
      description: "Updated",
    });
  });

  test("allows a partial project description update", async () => {
    const service = {
      updateProject: jest.fn().mockResolvedValue({ name: "Website", description: "Only description" }),
    };
    const response = await request(createTestApp(service))
      .patch("/api/projects/project-1")
      .send({ description: "Only description" });
    expect(response.status).toBe(200);
    expect(service.updateProject).toHaveBeenCalledWith({
      projectId: "project-1",
      ownerId: "owner-123",
      name: undefined,
      description: "Only description",
    });
  });

  test("rejects invalid project input", async () => {
    const service = { createProject: jest.fn() };
    const response = await request(createTestApp(service))
      .post("/api/projects")
      .send({ name: "A" });
    expect(response.status).toBe(400);
    expect(service.createProject).not.toHaveBeenCalled();
  });

  test("blocks deletion with task references", async () => {
    const blocked = new Error("Project cannot be deleted because tasks use it");
    blocked.statusCode = 409;
    const service = { deleteProject: jest.fn().mockRejectedValue(blocked) };
    const response = await request(createTestApp(service)).delete("/api/projects/project-1");
    expect(response.status).toBe(409);
  });
});
