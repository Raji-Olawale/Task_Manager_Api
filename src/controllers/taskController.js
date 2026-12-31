export function createTaskController(service) {
  return {
    async list(req, res) {
      const result = await service.listTasks({ ownerId: req.user.id, query: req.query });
      if (result.tasks) {
        res.status(200).json(result);
      } else {
        res.status(200).json({ tasks: result });
      }
    },
    async get(req, res) {
      const task = await service.getTask({ taskId: req.params.taskId, ownerId: req.user.id });
      res.status(200).json({ task });
    },
    async create(req, res) {
      const task = await service.createTask({ ownerId: req.user.id, ...req.body });
      res.status(201).json({ task });
    },
    async update(req, res) {
      const task = await service.updateTask({
        taskId: req.params.taskId,
        ownerId: req.user.id,
        updates: req.body,
      });
      res.status(200).json({ task });
    },
    async remove(req, res) {
      const result = await service.deleteTask({
        taskId: req.params.taskId,
        ownerId: req.user.id,
      });
      res.status(200).json(result);
    },
    async byCategory(req, res) {
      const tasks = await service.listByCategory({
        ownerId: req.user.id,
        categoryId: req.params.categoryId,
      });
      res.status(200).json({ tasks });
    },
    async byProject(req, res) {
      const tasks = await service.listByProject({
        ownerId: req.user.id,
        projectId: req.params.projectId,
      });
      res.status(200).json({ tasks });
    },
    async assign(req, res) {
      const task = await service.assignTask({
        taskId: req.params.taskId,
        creatorId: req.user.id,
        assigneeId: req.body.assigneeId,
      });
      res.status(200).json({ task });
    },
    async assignedToMe(req, res) {
      const tasks = await service.listAssignedToMe({ userId: req.user.id });
      res.status(200).json({ tasks });
    },
    async createdByMe(req, res) {
      const tasks = await service.listCreatedByMe({ userId: req.user.id });
      res.status(200).json({ tasks });
    },
    async dashboard(req, res) {
      const dashboard = await service.getDashboard({ userId: req.user.id });
      res.status(200).json({ dashboard });
    },
  };
}
