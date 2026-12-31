import { describe, expect, jest, test } from "@jest/globals";
import { createTaskService } from "../src/services/taskService.js";

describe("task service", () => {
  test("creates with the token owner and default status", async () => {
    const CategoryModel = {
      findOne: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439011" }),
    };
    const ProjectModel = {
      findOne: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439012" }),
    };
    const TaskModel = {
      create: jest.fn().mockImplementation(async (document) => document),
    };
    const service = createTaskService({ TaskModel, CategoryModel, ProjectModel });
    const task = await service.createTask({
      ownerId: "507f1f77bcf86cd799439013",
      title: "  Write tests ",
      category: "507f1f77bcf86cd799439011",
      project: "507f1f77bcf86cd799439012",
    });
    expect(task.creator).toBe("507f1f77bcf86cd799439013");
    expect(task.owner).toBe("507f1f77bcf86cd799439013");
    expect(task.status).toBe("Pending");
    expect(task.completedAt).toBeNull();
  });

  test("rejects an invalid category reference", async () => {
    const service = createTaskService({
      CategoryModel: { findOne: jest.fn().mockResolvedValue(null) },
      ProjectModel: { findOne: jest.fn().mockResolvedValue({}) },
      TaskModel: { create: jest.fn() },
    });
    await expect(service.createTask({
      ownerId: "507f1f77bcf86cd799439013",
      title: "Write tests",
      category: "507f1f77bcf86cd799439011",
      project: "507f1f77bcf86cd799439012",
    })).rejects.toMatchObject({ statusCode: 404 });
  });

  test("sets completedAt on completion and clears it on reopening", async () => {
    const task = {
      _id: "task-1",
      creator: "507f1f77bcf86cd799439013",
      category: "507f1f77bcf86cd799439011",
      project: "507f1f77bcf86cd799439012",
      status: "Pending",
      completedAt: null,
      save: jest.fn().mockResolvedValue(undefined),
    };
    const TaskModel = {
      findOne: jest.fn().mockResolvedValue(task),
    };
    const CategoryModel = { findOne: jest.fn().mockResolvedValue({}) };
    const ProjectModel = { findOne: jest.fn().mockResolvedValue({}) };
    const service = createTaskService({ TaskModel, CategoryModel, ProjectModel });

    await service.updateTask({
      taskId: "task-1",
      ownerId: "507f1f77bcf86cd799439013",
      updates: { status: "Completed" },
    });
    expect(task.completedAt).toBeInstanceOf(Date);

    await service.updateTask({
      taskId: "task-1",
      ownerId: "507f1f77bcf86cd799439013",
      updates: { status: "In Progress" },
    });
    expect(task.completedAt).toBeNull();
  });

  test("does not allow another owner to view a private task", async () => {
    const TaskModel = { findOne: jest.fn().mockResolvedValue(null) };
    const service = createTaskService({ TaskModel });
    await expect(service.getTask({
      taskId: "task-1",
      ownerId: "attacker",
    })).rejects.toMatchObject({ statusCode: 404 });
  });

  test("rejects assignment to an inactive or missing user", async () => {
    const task = {
      creator: "507f1f77bcf86cd799439013",
      save: jest.fn(),
    };
    const TaskModel = { findOne: jest.fn().mockResolvedValue(task) };
    const UserModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      }),
    };
    const service = createTaskService({ TaskModel, UserModel });

    await expect(service.assignTask({
      taskId: "task-1",
      creatorId: "507f1f77bcf86cd799439013",
      assigneeId: "507f1f77bcf86cd799439014",
    })).rejects.toMatchObject({ statusCode: 404 });
  });

  test("allows an assignee to update status only", async () => {
    const task = {
      creator: "507f1f77bcf86cd799439013",
      assignee: "507f1f77bcf86cd799439014",
      status: "Pending",
      completedAt: null,
      save: jest.fn().mockResolvedValue(undefined),
    };
    const TaskModel = { findOne: jest.fn().mockResolvedValue(task) };
    const service = createTaskService({ TaskModel });

    await service.updateTask({
      taskId: "task-1",
      ownerId: "507f1f77bcf86cd799439014",
      updates: { status: "In Progress" },
    });
    expect(task.status).toBe("In Progress");

    await expect(service.updateTask({
      taskId: "task-1",
      ownerId: "507f1f77bcf86cd799439014",
      updates: { title: "Changed" },
    })).rejects.toMatchObject({ statusCode: 403 });
  });

  test("escapes regex search input and paginates the visible scope", async () => {
    let capturedFilter;
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    const TaskModel = {
      find: jest.fn((filter) => {
        capturedFilter = filter;
        return chain;
      }),
      countDocuments: jest.fn().mockResolvedValue(0),
    };
    const service = createTaskService({ TaskModel });
    const result = await service.listTasks({
      ownerId: "507f1f77bcf86cd799439013",
      query: { search: "a.b", page: "2", pageSize: "5" },
    });

    expect(capturedFilter.$or).toEqual(expect.arrayContaining([
      { owner: "507f1f77bcf86cd799439013" },
    ]));
    expect(capturedFilter.$and[0].$or[0].title.source).toBe("a\\.b");
    expect(result.pagination).toEqual({
      currentPage: 2,
      pageSize: 5,
      total: 0,
    });
  });

  test("sorts priorities in logical order", async () => {
    const tasks = [
      { priority: "Low" },
      { priority: "Urgent" },
      { priority: "Medium" },
      { priority: "High" },
    ];
    const TaskModel = {
      aggregate: jest.fn().mockResolvedValue(tasks),
      countDocuments: jest.fn().mockResolvedValue(tasks.length),
      populate: jest.fn().mockImplementation(async (result) => result),
    };
    const service = createTaskService({ TaskModel });
    const result = await service.listTasks({
      ownerId: "507f1f77bcf86cd799439013",
      query: { sortBy: "priority", sortDirection: "desc", pageSize: "10" },
    });
    const pipeline = TaskModel.aggregate.mock.calls[0][0];
    expect(result.tasks).toHaveLength(4);
    expect(pipeline.find((stage) => stage.$addFields).$addFields._priorityRank.$switch.branches.map(({ case: match, then }) => [
      match.$eq[1],
      then,
    ])).toEqual([
      ["Low", 1],
      ["Medium", 2],
      ["High", 3],
      ["Urgent", 4],
    ]);
    expect(pipeline).toEqual(expect.arrayContaining([
      expect.objectContaining({ $sort: { _priorityRank: -1 } }),
      expect.objectContaining({ $skip: 0 }),
      expect.objectContaining({ $limit: 10 }),
    ]));
  });

  test("builds dashboard totals from the user-visible task scope", async () => {
    const countDocuments = jest.fn()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(2);
    const TaskModel = { countDocuments };
    const service = createTaskService({ TaskModel });
    const dashboard = await service.getDashboard({
      userId: "507f1f77bcf86cd799439013",
    });

    expect(dashboard.timezone).toBe("UTC");
    expect(dashboard.total).toBe(4);
    expect(dashboard.completion.completed).toBe(2);
    expect(dashboard.completion.rate).toBe(50);
    expect(countDocuments.mock.calls[0][0].$or).toBeDefined();
  });
});
