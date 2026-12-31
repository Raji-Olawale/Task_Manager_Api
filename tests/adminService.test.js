import { describe, expect, jest, test } from "@jest/globals";
import { createAdminService } from "../src/services/adminService.js";

describe("admin service", () => {
  test("selects only safe fields for user lists", async () => {
    const query = {
      select: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([{ email: "person@example.com" }]),
    };
    const UserModel = {
      find: jest.fn().mockReturnValue(query),
      countDocuments: jest.fn().mockResolvedValue(1),
    };
    const service = createAdminService({ UserModel });
    await service.listUsers();
    expect(query.select).toHaveBeenCalledWith(expect.not.stringContaining("passwordHash"));
  });

  test("increments tokenVersion when deactivating or reactivating", async () => {
    const query = { select: jest.fn().mockResolvedValue({ isActive: false }) };
    const UserModel = { findByIdAndUpdate: jest.fn().mockReturnValue(query) };
    const service = createAdminService({ UserModel });
    await service.setUserActive({ userId: "507f1f77bcf86cd799439011", isActive: false });
    expect(UserModel.findByIdAndUpdate).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      { $set: { isActive: false }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true },
    );
  });

  test("returns platform statistics", async () => {
    const UserModel = {
      countDocuments: jest.fn()
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(1),
    };
    const TaskModel = {
      countDocuments: jest.fn()
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(1),
    };
    const service = createAdminService({
      UserModel,
      TaskModel,
      CategoryModel: { countDocuments: jest.fn().mockResolvedValue(5) },
      ProjectModel: { countDocuments: jest.fn().mockResolvedValue(2) },
    });
    const stats = await service.getPlatformStats();
    expect(stats.users).toEqual({ total: 4, active: 3, inactive: 1 });
    expect(stats.tasks.byStatus.Completed).toBe(4);
    expect(stats.categories).toBe(5);
  });

  test("refuses to delete a resource that is not invalid", async () => {
    const TaskModel = {
      findById: jest.fn().mockResolvedValue({
        category: "507f1f77bcf86cd799439011",
        project: "507f1f77bcf86cd799439012",
        creator: "507f1f77bcf86cd799439013",
        owner: "507f1f77bcf86cd799439013",
        assignee: null,
      }),
    };
    const lookup = { select: jest.fn().mockResolvedValue({ _id: "exists" }) };
    const UserModel = { findById: jest.fn().mockReturnValue(lookup) };
    const CategoryModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: "category", isSystem: true }),
      }),
    };
    const ProjectModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: "project", owner: "owner-id" }),
      }),
    };
    const service = createAdminService({ TaskModel, UserModel, CategoryModel, ProjectModel });
    await expect(service.deleteInvalidResource({
      resourceType: "task",
      resourceId: "507f1f77bcf86cd799439014",
    })).rejects.toMatchObject({ statusCode: 409 });
  });
});
