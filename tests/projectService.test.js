import { describe, expect, jest, test } from "@jest/globals";
import { createProjectService } from "../src/services/projectService.js";

describe("project service", () => {
  test("creates a project for the supplied owner", async () => {
    const ProjectModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ name: "Website", owner: "owner-123" }),
    };
    const service = createProjectService({ ProjectModel });
    const project = await service.createProject({
      ownerId: "owner-123",
      name: "  Website ",
      description: "  Build the site  ",
    });
    expect(ProjectModel.create).toHaveBeenCalledWith({
      name: "Website",
      description: "Build the site",
      owner: "owner-123",
    });
    expect(project.owner).toBe("owner-123");
  });

  test("rejects duplicate names for the same owner", async () => {
    const ProjectModel = {
      findOne: jest.fn().mockResolvedValue({ _id: "project-1" }),
    };
    const service = createProjectService({ ProjectModel });
    await expect(service.createProject({
      ownerId: "owner-123",
      name: "Website",
    })).rejects.toMatchObject({ statusCode: 409 });
  });

  test("returns 404 for another owner's project", async () => {
    const ProjectModel = { findOne: jest.fn().mockResolvedValue(null) };
    const service = createProjectService({ ProjectModel });
    await expect(service.getProject({
      projectId: "project-1",
      ownerId: "attacker",
    })).rejects.toMatchObject({ statusCode: 404 });
  });

  test("blocks deletion while tasks use the project", async () => {
    const ProjectModel = {
      findOne: jest.fn().mockResolvedValue({
        _id: { toString: () => "project-1" },
      }),
    };
    const TaskModel = { countDocuments: jest.fn().mockResolvedValue(1) };
    const service = createProjectService({ ProjectModel, TaskModel });
    await expect(service.deleteProject({
      projectId: "project-1",
      ownerId: "owner-123",
    })).rejects.toMatchObject({ statusCode: 409 });
  });
});
