import mongoose from "mongoose";
import Task from "../models/Task.js";
import Category from "../models/Category.js";
import Project from "../models/Project.js";
import User from "../models/User.js";

export function createTaskService({
  TaskModel = Task,
  CategoryModel = Category,
  ProjectModel = Project,
  UserModel = User,
} = {}) {
  function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function parsePositiveInteger(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  function castObjectIdFilters(value, field = "") {
    if (Array.isArray(value)) {
      return value.map((item) => castObjectIdFilters(item, field));
    }
    if (value && typeof value === "object" && !(value instanceof Date) && !(value instanceof RegExp)) {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, castObjectIdFilters(item, key)]),
      );
    }
    const objectIdFields = new Set(["owner", "creator", "assignee", "category", "project", "_id"]);
    if (objectIdFields.has(field) && typeof value === "string" && mongoose.isValidObjectId(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    return value;
  }

  function buildVisibleTaskFilter(userId) {
    return { $or: [{ owner: userId }, { creator: userId }, { assignee: userId }] };
  }

  async function findOwnedTask(taskId, ownerId) {
    const task = await TaskModel.findOne({
      _id: taskId,
      $or: [{ owner: ownerId }, { creator: ownerId }, { assignee: ownerId }],
    });
    if (!task) {
      const error = new Error("Task not found");
      error.statusCode = 404;
      throw error;
    }
    return task;
  }

  async function validateReferences({ categoryId, projectId, ownerId }) {
    if (!mongoose.isValidObjectId(categoryId)) {
      const error = new Error("Category is invalid");
      error.statusCode = 400;
      throw error;
    }
    if (!mongoose.isValidObjectId(projectId)) {
      const error = new Error("Project is invalid");
      error.statusCode = 400;
      throw error;
    }

    const category = await CategoryModel.findOne({
      _id: categoryId,
      $or: [{ isSystem: true }, { owner: ownerId }],
    });
    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      throw error;
    }

    const project = await ProjectModel.findOne({ _id: projectId, owner: ownerId });
    if (!project) {
      const error = new Error("Project not found");
      error.statusCode = 404;
      throw error;
    }
  }

  function applyStatus(task, status) {
    task.status = status;
    task.completedAt = status === "Completed" ? new Date() : null;
  }

  return {
    async listTasks({ ownerId, query = {} }) {
      const filter = buildVisibleTaskFilter(ownerId);
      const allowedQueryFields = new Set([
        "search", "status", "priority", "category", "project", "dueDate",
        "dueFrom", "dueTo", "overdue", "sortBy", "sortDirection", "page", "pageSize",
      ]);
      if (Object.keys(query).some((field) => !allowedQueryFields.has(field))) {
        const error = new Error("Unsupported task query parameter");
        error.statusCode = 400;
        throw error;
      }
      if (Object.values(query).some((value) => typeof value !== "string")) {
        const error = new Error("Task query values must be strings");
        error.statusCode = 400;
        throw error;
      }
      for (const field of ["page", "pageSize"]) {
        if (query[field] !== undefined && (!/^\d+$/.test(query[field]) || Number(query[field]) < 1)) {
          const error = new Error(`${field} must be a positive whole number`);
          error.statusCode = 400;
          throw error;
        }
      }
      if (query.sortBy && !["createdAt", "dueDate", "priority"].includes(query.sortBy)) {
        const error = new Error("Sort field is invalid");
        error.statusCode = 400;
        throw error;
      }

      const validStatuses = ["Pending", "In Progress", "Completed", "Cancelled"];
      const validPriorities = ["Low", "Medium", "High", "Urgent"];
      if (query.status && !validStatuses.includes(query.status)) {
        const error = new Error("Status filter is invalid");
        error.statusCode = 400;
        throw error;
      }
      if (query.priority && !validPriorities.includes(query.priority)) {
        const error = new Error("Priority filter is invalid");
        error.statusCode = 400;
        throw error;
      }
      if (query.overdue && !["true", "false"].includes(query.overdue)) {
        const error = new Error("Overdue filter must be true or false");
        error.statusCode = 400;
        throw error;
      }
      if (query.sortDirection && !["asc", "desc"].includes(query.sortDirection)) {
        const error = new Error("Sort direction must be asc or desc");
        error.statusCode = 400;
        throw error;
      }

      if (query.search?.trim()) {
        const search = new RegExp(escapeRegex(query.search.trim()), "i");
        filter.$and = [{ $or: [{ title: search }, { description: search }] }];
      }
      if (query.status) filter.status = query.status;
      if (query.priority) filter.priority = query.priority;
      if (query.category) {
        if (!mongoose.isValidObjectId(query.category)) {
          const error = new Error("Category filter is invalid");
          error.statusCode = 400;
          throw error;
        }
        filter.category = query.category;
      }
      if (query.project) {
        if (!mongoose.isValidObjectId(query.project)) {
          const error = new Error("Project filter is invalid");
          error.statusCode = 400;
          throw error;
        }
        filter.project = query.project;
      }

      if (query.dueDate) {
        const date = new Date(query.dueDate);
        if (Number.isNaN(date.getTime())) {
          const error = new Error("Due date is invalid");
          error.statusCode = 400;
          throw error;
        }
        const nextDay = new Date(date);
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        filter.dueDate = { $gte: date, $lt: nextDay };
      }

      if (query.dueFrom || query.dueTo) {
        filter.dueDate = filter.dueDate ?? {};
        if (query.dueFrom) {
          const from = new Date(query.dueFrom);
          if (Number.isNaN(from.getTime())) {
            const error = new Error("dueFrom is invalid");
            error.statusCode = 400;
            throw error;
          }
          filter.dueDate.$gte = from;
        }
        if (query.dueTo) {
          const to = new Date(query.dueTo);
          if (Number.isNaN(to.getTime())) {
            const error = new Error("dueTo is invalid");
            error.statusCode = 400;
            throw error;
          }
          filter.dueDate.$lte = to;
        }
        if (filter.dueDate.$gte && filter.dueDate.$lte && filter.dueDate.$gte > filter.dueDate.$lte) {
          const error = new Error("Due date range is invalid");
          error.statusCode = 400;
          throw error;
        }
      }

      if (query.overdue === "true") {
        const now = new Date();
        const todayStart = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
        ));
        filter.$and = [
          ...(filter.$and ?? []),
          { dueDate: { $lt: todayStart } },
          { status: { $nin: ["Completed", "Cancelled"] } },
        ];
      }

      const page = parsePositiveInteger(query.page, 1);
      const pageSize = Math.min(parsePositiveInteger(query.pageSize, 10), 100);
      const allowedSorts = ["createdAt", "dueDate", "priority"];
      const sortBy = allowedSorts.includes(query.sortBy) ? query.sortBy : "createdAt";
      const sortDirection = query.sortDirection === "asc" ? 1 : -1;

      let tasks;
      let total;

      if (sortBy === "priority") {
        const [sortedTasks, count] = await Promise.all([
          TaskModel.aggregate([
            { $match: castObjectIdFilters(filter) },
            {
              $addFields: {
                _priorityRank: {
                  $switch: {
                    branches: [
                      { case: { $eq: ["$priority", "Low"] }, then: 1 },
                      { case: { $eq: ["$priority", "Medium"] }, then: 2 },
                      { case: { $eq: ["$priority", "High"] }, then: 3 },
                      { case: { $eq: ["$priority", "Urgent"] }, then: 4 },
                    ],
                    default: 0,
                  },
                },
              },
            },
            { $sort: { _priorityRank: sortDirection } },
            { $skip: (page - 1) * pageSize },
            { $limit: pageSize },
            { $project: { _priorityRank: 0 } },
          ]),
          TaskModel.countDocuments(filter),
        ]);
        total = count;
        tasks = await TaskModel.populate(sortedTasks, "category project assignee");
      } else {
        const sort = { [sortBy]: sortDirection };
        [tasks, total] = await Promise.all([
          TaskModel.find(filter)
            .populate("category project assignee")
            .sort(sort)
            .skip((page - 1) * pageSize)
            .limit(pageSize),
          TaskModel.countDocuments(filter),
        ]);
      }

      return {
        tasks,
        pagination: {
          currentPage: page,
          pageSize,
          total,
        },
      };
    },

    async getTask({ taskId, ownerId }) {
      return findOwnedTask(taskId, ownerId);
    },

    async createTask({ ownerId, title, description = "", category, project, status = "Pending", priority = "Medium", dueDate = null }) {
      await validateReferences({ categoryId: category, projectId: project, ownerId });
      return TaskModel.create({
        title: title.trim(),
        description: description.trim(),
        category,
        project,
        status,
        priority,
        dueDate: dueDate ? new Date(dueDate) : null,
        creator: ownerId,
        owner: ownerId,
        completedAt: status === "Completed" ? new Date() : null,
      });
    },

    async updateTask({ taskId, ownerId, updates }) {
      const task = await findOwnedTask(taskId, ownerId);
      const isCreator = task.creator?.toString() === ownerId;
      const isAssignee = task.assignee?.toString() === ownerId;
      const updateKeys = Object.keys(updates);

      if (!isCreator && (!isAssignee || updateKeys.some((key) => key !== "status"))) {
        const error = new Error("An assignee can update only task status");
        error.statusCode = 403;
        throw error;
      }

      if (isCreator && (updates.category || updates.project)) {
        await validateReferences({
          categoryId: updates.category ?? task.category,
          projectId: updates.project ?? task.project,
          ownerId,
        });
      }

      if (isCreator) {
        if (updates.title !== undefined) task.title = updates.title.trim();
        if (updates.description !== undefined) task.description = updates.description.trim();
        if (updates.category !== undefined) task.category = updates.category;
        if (updates.project !== undefined) task.project = updates.project;
        if (updates.priority !== undefined) task.priority = updates.priority;
        if (updates.dueDate !== undefined) task.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
      }
      if (updates.status !== undefined) applyStatus(task, updates.status);

      await task.save();
      return task;
    },

    async deleteTask({ taskId, ownerId }) {
      const task = await findOwnedTask(taskId, ownerId);
      if (task.creator?.toString() !== ownerId) {
        const error = new Error("Only the creator can delete this task");
        error.statusCode = 403;
        throw error;
      }
      await TaskModel.deleteOne({ _id: task._id });
      return { id: task._id.toString(), deleted: true };
    },

    async listByCategory({ ownerId, categoryId }) {
      const visible = buildVisibleTaskFilter(ownerId);
      visible.category = categoryId;
      return TaskModel.find(visible).populate("category project assignee").sort({ createdAt: -1 });
    },

    async listByProject({ ownerId, projectId }) {
      const visible = buildVisibleTaskFilter(ownerId);
      visible.project = projectId;
      return TaskModel.find(visible).populate("category project assignee").sort({ createdAt: -1 });
    },

    async assignTask({ taskId, creatorId, assigneeId }) {
      const task = await findOwnedTask(taskId, creatorId);
      if (task.creator?.toString() !== creatorId) {
        const error = new Error("Only the creator can assign this task");
        error.statusCode = 403;
        throw error;
      }
      if (!mongoose.isValidObjectId(assigneeId)) {
        const error = new Error("Assignee ID is invalid");
        error.statusCode = 400;
        throw error;
      }
      const assignee = await UserModel.findOne({
        _id: assigneeId,
        isActive: true,
      }).select("_id");
      if (!assignee) {
        const error = new Error("Assignee must be an existing active user");
        error.statusCode = 404;
        throw error;
      }
      task.assignee = assigneeId;
      await task.save();
      return task;
    },

    async listAssignedToMe({ userId }) {
      return TaskModel.find({ assignee: userId }).populate("category project").sort({ createdAt: -1 });
    },

    async listCreatedByMe({ userId }) {
      return TaskModel.find({ creator: userId }).populate("category project").sort({ createdAt: -1 });
    },

    async getDashboard({ userId }) {
      const visible = buildVisibleTaskFilter(userId);
      const now = new Date();
      const todayStart = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
      ));
      const todayEnd = new Date(todayStart);
      todayEnd.setUTCDate(todayEnd.getUTCDate() + 1);
      const statuses = ["Pending", "In Progress", "Completed", "Cancelled"];
      const statusCounts = await Promise.all(statuses.map((status) => TaskModel.countDocuments({
        ...visible,
        status,
      })));

      const [total, overdue, dueToday, upcoming, completedTasks, allCompletedTasks] = await Promise.all([
        TaskModel.countDocuments(visible),
        TaskModel.countDocuments({
          ...visible,
          dueDate: { $lt: todayStart },
          status: { $nin: ["Completed", "Cancelled"] },
        }),
        TaskModel.countDocuments({
          ...visible,
          dueDate: { $gte: todayStart, $lt: todayEnd },
        }),
        TaskModel.countDocuments({
          ...visible,
          dueDate: { $gte: todayEnd },
          status: { $nin: ["Completed", "Cancelled"] },
        }),
        TaskModel.countDocuments({
          ...visible,
          status: "Completed",
          completedAt: { $ne: null },
        }),
        TaskModel.countDocuments({
          ...visible,
          status: "Completed",
        }),
      ]);

      return {
        timezone: "UTC",
        total,
        byStatus: Object.fromEntries(statuses.map((status, index) => [status, statusCounts[index]])),
        overdue,
        dueToday,
        upcoming,
        completion: {
          completed: allCompletedTasks,
          withCompletionTimestamp: completedTasks,
          rate: total === 0 ? 0 : Number(((allCompletedTasks / total) * 100).toFixed(2)),
        },
      };
    },
  };
}

export const taskService = createTaskService();
