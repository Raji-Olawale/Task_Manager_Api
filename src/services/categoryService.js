import Category from "../models/Category.js";
import Task from "../models/Task.js";

export const DEFAULT_CATEGORIES = ["Work", "Personal", "Study", "Shopping", "Health"];

export async function ensureDefaultCategories(CategoryModel = Category) {
  await Promise.all(DEFAULT_CATEGORIES.map((name) => CategoryModel.updateOne(
    { name: name.toLowerCase(), isSystem: true },
    { $set: { name: name.toLowerCase(), owner: null, isSystem: true } },
    { upsert: true, runValidators: true },
  )));
}

export function createCategoryService({ CategoryModel = Category, TaskModel = Task } = {}) {
  async function findOwnedCategory(categoryId, userId) {
    const category = await CategoryModel.findOne({
      _id: categoryId,
      owner: userId,
      isSystem: false,
    });
    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      throw error;
    }
    return category;
  }

  return {
    async listCategories({ userId }) {
      return CategoryModel.find({
        $or: [{ isSystem: true }, { owner: userId }],
      }).sort({ isSystem: -1, name: 1 });
    },

    async createCategory({ userId, name }) {
      const normalizedName = name.trim().toLowerCase();
      const existing = await CategoryModel.findOne({
        name: normalizedName,
        owner: userId,
        isSystem: false,
      });
      if (existing) {
        const error = new Error("A category with this name already exists");
        error.statusCode = 409;
        throw error;
      }

      try {
        return await CategoryModel.create({
          name: normalizedName,
          owner: userId,
          isSystem: false,
        });
      } catch (error) {
        if (error.code === 11000) {
          const duplicateError = new Error("A category with this name already exists");
          duplicateError.statusCode = 409;
          throw duplicateError;
        }
        throw error;
      }
    },

    async updateCategory({ categoryId, userId, name }) {
      const category = await findOwnedCategory(categoryId, userId);
      const normalizedName = name.trim().toLowerCase();
      const duplicate = await CategoryModel.findOne({
        _id: { $ne: categoryId },
        name: normalizedName,
        owner: userId,
        isSystem: false,
      });
      if (duplicate) {
        const error = new Error("A category with this name already exists");
        error.statusCode = 409;
        throw error;
      }
      category.name = normalizedName;
      await category.save();
      return category;
    },

    async deleteCategory({ categoryId, userId }) {
      const category = await findOwnedCategory(categoryId, userId);
      const taskCount = await TaskModel.countDocuments({ category: categoryId });
      if (taskCount > 0) {
        const error = new Error("Category cannot be deleted because tasks use it");
        error.statusCode = 409;
        throw error;
      }
      await CategoryModel.deleteOne({ _id: category._id });
      return { id: category._id.toString(), deleted: true };
    },
  };
}

export const categoryService = createCategoryService();