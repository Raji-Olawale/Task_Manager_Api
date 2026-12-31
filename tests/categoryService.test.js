import { describe, expect, jest, test } from "@jest/globals";
import { createCategoryService, ensureDefaultCategories } from "../src/services/categoryService.js";

describe("category service", () => {
  test("seeds the default system categories", async () => {
    const updateOne = jest.fn().mockResolvedValue({ acknowledged: true });
    await ensureDefaultCategories({ updateOne });
    expect(updateOne).toHaveBeenCalledTimes(5);
  });

  test("creates a normalized custom category", async () => {
    const CategoryModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ name: "vephla", owner: "user-123" }),
    };
    const service = createCategoryService({ CategoryModel });
    const category = await service.createCategory({ userId: "user-123", name: "  Vephla " });
    expect(CategoryModel.create).toHaveBeenCalledWith({
      name: "vephla",
      owner: "user-123",
      isSystem: false,
    });
    expect(category.name).toBe("vephla");
  });

  test("rejects a second custom category with the same name", async () => {
    const CategoryModel = {
      findOne: jest.fn().mockResolvedValue({ _id: "category-1" }),
    };
    const service = createCategoryService({ CategoryModel });
    await expect(service.createCategory({ userId: "user-123", name: "Work" }))
      .rejects.toMatchObject({ statusCode: 409 });
  });

  test("does not allow another owner to update a category", async () => {
    const CategoryModel = { findOne: jest.fn().mockResolvedValue(null) };
    const service = createCategoryService({ CategoryModel });
    await expect(service.updateCategory({
      categoryId: "category-1",
      userId: "other-user",
      name: "Changed",
    })).rejects.toMatchObject({ statusCode: 404 });
  });

  test("blocks deletion while tasks still use the category", async () => {
    const CategoryModel = {
      findOne: jest.fn().mockResolvedValue({
        _id: { toString: () => "category-1" },
      }),
    };
    const TaskModel = { countDocuments: jest.fn().mockResolvedValue(2) };
    const service = createCategoryService({ CategoryModel, TaskModel });
    await expect(service.deleteCategory({
      categoryId: "category-1",
      userId: "user-123",
    })).rejects.toMatchObject({ statusCode: 409 });
  });
});