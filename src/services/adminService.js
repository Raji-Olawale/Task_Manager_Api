import mongoose from "mongoose";
import User from "../models/User.js";
import Task from "../models/Task.js";
import Category from "../models/Category.js";
import Project from "../models/Project.js";

const SAFE_USER_FIELDS = "_id email role displayName isActive createdAt updatedAt";
const STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"];

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function createAdminService({
  UserModel = User,
  TaskModel = Task,
  CategoryModel = Category,
  ProjectModel = Project,
} = {}) {
  return {
    async listUsers({ query = {} } = {}) {
      const filter = {};
      if (query.role && !["user", "admin"].includes(query.role)) {
        throw httpError(400, "Role filter is invalid");
      }
      if (query.active && !["true", "false"].includes(query.active)) {
        throw httpError(400, "Active filter must be true or false");
      }
      if (query.role) filter.role = query.role;
      if (query.active === "true") filter.isActive = true;
      if (query.active === "false") filter.isActive = false;
      if (query.search?.trim()) {
        const search = new RegExp(escapeRegex(query.search.trim()), "i");
        filter.$or = [{ email: search }, { displayName: search }];
      }
      const page = positiveInteger(query.page, 1);
      const pageSize = Math.min(positiveInteger(query.pageSize, 20), 100);
      const [users, total] = await Promise.all([
        UserModel.find(filter)
          .select(SAFE_USER_FIELDS)
          .sort({ createdAt: -1 })
          .skip((page - 1) * pageSize)
          .limit(pageSize),
        UserModel.countDocuments(filter),
      ]);
      return { users, pagination: { currentPage: page, pageSize, total } };
    },

    async getUser({ userId }) {
      if (!mongoose.isValidObjectId(userId)) throw httpError(400, "User ID is invalid");
      const user = await UserModel.findById(userId).select(SAFE_USER_FIELDS);
      if (!user) throw httpError(404, "User not found");
      return user;
    },

    async setUserActive({ userId, isActive }) {
      if (!mongoose.isValidObjectId(userId)) throw httpError(400, "User ID is invalid");
      const user = await UserModel.findByIdAndUpdate(
        userId,
        { $set: { isActive }, $inc: { tokenVersion: 1 } },
        { new: true, runValidators: true },
      ).select(SAFE_USER_FIELDS);
      if (!user) throw httpError(404, "User not found");
      return user;
    },

    async getPlatformStats() {
      const [users, activeUsers, inactiveUsers, tasks, categories, projects, ...statusCounts] = await Promise.all([
        UserModel.countDocuments({}),
        UserModel.countDocuments({ isActive: true }),
        UserModel.countDocuments({ isActive: false }),
        TaskModel.countDocuments({}),
        CategoryModel.countDocuments({}),
        ProjectModel.countDocuments({}),
        ...STATUSES.map((status) => TaskModel.countDocuments({ status })),
      ]);
      return {
        users: { total: users, active: activeUsers, inactive: inactiveUsers },
        tasks: {
          total: tasks,
          byStatus: Object.fromEntries(STATUSES.map((status, index) => [status, statusCounts[index]])),
        },
        categories,
        projects,
      };
    },

    async listTasks({ query = {} } = {}) {
      const filter = {};
      if (query.status && !STATUSES.includes(query.status)) throw httpError(400, "Status filter is invalid");
      if (query.priority && !["Low", "Medium", "High", "Urgent"].includes(query.priority)) {
        throw httpError(400, "Priority filter is invalid");
      }
      if (query.status) filter.status = query.status;
      if (query.priority) {
        filter.priority = query.priority;
      }
      if (query.userId) {
        if (!mongoose.isValidObjectId(query.userId)) throw httpError(400, "User ID filter is invalid");
        filter.$or = [
          { creator: query.userId },
          { owner: query.userId },
          { assignee: query.userId },
        ];
      }
      const page = positiveInteger(query.page, 1);
      const pageSize = Math.min(positiveInteger(query.pageSize, 20), 100);
      const [tasks, total] = await Promise.all([
        TaskModel.find(filter)
          .populate("category project creator assignee", SAFE_USER_FIELDS)
          .sort({ createdAt: -1 })
          .skip((page - 1) * pageSize)
          .limit(pageSize),
        TaskModel.countDocuments(filter),
      ]);
      return { tasks, pagination: { currentPage: page, pageSize, total } };
    },

    async listInvalidResources() {
      const taskPipeline = [
        { $lookup: { from: CategoryModel.collection.name, localField: "category", foreignField: "_id", as: "_categoryRef" } },
        { $lookup: { from: UserModel.collection.name, localField: "_categoryRef.owner", foreignField: "_id", as: "_categoryOwnerRef" } },
        { $lookup: { from: ProjectModel.collection.name, localField: "project", foreignField: "_id", as: "_projectRef" } },
        { $lookup: { from: UserModel.collection.name, localField: "_projectRef.owner", foreignField: "_id", as: "_projectOwnerRef" } },
        { $lookup: { from: UserModel.collection.name, localField: "creator", foreignField: "_id", as: "_creatorRef" } },
        { $lookup: { from: UserModel.collection.name, localField: "owner", foreignField: "_id", as: "_ownerRef" } },
        { $lookup: { from: UserModel.collection.name, localField: "assignee", foreignField: "_id", as: "_assigneeRef" } },
        {
          $match: {
            $expr: {
              $or: [
                { $eq: [{ $size: "$_categoryRef" }, 0] },
                {
                  $and: [
                    { $eq: [{ $arrayElemAt: ["$_categoryRef.isSystem", 0] }, false] },
                    { $eq: [{ $size: "$_categoryOwnerRef" }, 0] },
                  ],
                },
                { $eq: [{ $size: "$_projectRef" }, 0] },
                { $eq: [{ $size: "$_projectOwnerRef" }, 0] },
                { $eq: [{ $size: "$_creatorRef" }, 0] },
                { $eq: [{ $size: "$_ownerRef" }, 0] },
                {
                  $and: [
                    { $ne: [{ $ifNull: ["$assignee", null] }, null] },
                    { $eq: [{ $size: "$_assigneeRef" }, 0] },
                  ],
                },
              ],
            },
          },
        },
        { $project: { title: 1, category: 1, project: 1, creator: 1, owner: 1, assignee: 1 } },
      ];
      const projectPipeline = [
        { $lookup: { from: UserModel.collection.name, localField: "owner", foreignField: "_id", as: "_ownerRef" } },
        { $match: { $expr: { $eq: [{ $size: "$_ownerRef" }, 0] } } },
        { $project: { name: 1, owner: 1 } },
      ];
      const categoryPipeline = [
        { $lookup: { from: UserModel.collection.name, localField: "owner", foreignField: "_id", as: "_ownerRef" } },
        {
          $match: {
            isSystem: false,
            $expr: {
              $or: [
                { $eq: [{ $ifNull: ["$owner", null] }, null] },
                { $eq: [{ $size: "$_ownerRef" }, 0] },
              ],
            },
          },
        },
        { $project: { name: 1, owner: 1 } },
      ];
      const [tasks, projects, categories] = await Promise.all([
        TaskModel.aggregate(taskPipeline),
        ProjectModel.aggregate(projectPipeline),
        CategoryModel.aggregate(categoryPipeline),
      ]);
      return { tasks, projects, categories };
    },

    async deleteInvalidResource({ resourceType, resourceId }) {
      if (!mongoose.isValidObjectId(resourceId)) throw httpError(400, "Resource ID is invalid");
      const definitions = {
        task: {
          Model: TaskModel,
          async isInvalid(resource) {
            const [category, project, creator, owner, assignee] = await Promise.all([
              CategoryModel.findById(resource.category).select("_id owner isSystem"),
              ProjectModel.findById(resource.project).select("_id owner"),
              UserModel.findById(resource.creator).select("_id"),
              UserModel.findById(resource.owner).select("_id"),
              resource.assignee ? UserModel.findById(resource.assignee).select("_id") : null,
            ]);
            const [categoryOwner, projectOwner] = await Promise.all([
              category?.isSystem ? true : category?.owner
                ? UserModel.findById(category.owner).select("_id")
                : false,
              project?.owner ? UserModel.findById(project.owner).select("_id") : false,
            ]);
            return !category || !categoryOwner || !project || !projectOwner
              || !creator || !owner || (resource.assignee && !assignee);
          },
        },
        project: {
          Model: ProjectModel,
          async isInvalid(resource) {
            return !(await UserModel.findById(resource.owner).select("_id"));
          },
        },
        category: {
          Model: CategoryModel,
          async isInvalid(resource) {
            return !resource.isSystem && (!resource.owner || !(await UserModel.findById(resource.owner).select("_id")));
          },
        },
      };
      const definition = definitions[resourceType];
      if (!definition) throw httpError(400, "Resource type must be task, project, or category");
      const resource = await definition.Model.findById(resourceId);
      if (!resource) throw httpError(404, "Resource not found");
      if (!(await definition.isInvalid(resource))) {
        throw httpError(409, "Resource is valid and cannot be removed as invalid");
      }
      if (resourceType === "category" && await TaskModel.countDocuments({ category: resource._id })) {
        throw httpError(409, "Delete invalid tasks referencing this category first");
      }
      if (resourceType === "project" && await TaskModel.countDocuments({ project: resource._id })) {
        throw httpError(409, "Delete invalid tasks referencing this project first");
      }
      await definition.Model.deleteOne({ _id: resource._id });
      return { id: resource._id.toString(), resourceType, deleted: true };
    },
  };
}

export const adminService = createAdminService();
