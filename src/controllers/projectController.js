export function createProjectController(service) {
  return {
    async list(req, res) {
      const projects = await service.listProjects({ ownerId: req.user.id });
      res.status(200).json({ projects });
    },
    async get(req, res) {
      const project = await service.getProject({
        projectId: req.params.projectId,
        ownerId: req.user.id,
      });
      res.status(200).json({ project });
    },
    async create(req, res) {
      const project = await service.createProject({
        ownerId: req.user.id,
        name: req.body.name,
        description: req.body.description,
      });
      res.status(201).json({ project });
    },
    async update(req, res) {
      const project = await service.updateProject({
        projectId: req.params.projectId,
        ownerId: req.user.id,
        name: req.body.name,
        description: req.body.description,
      });
      res.status(200).json({ project });
    },
    async remove(req, res) {
      const result = await service.deleteProject({
        projectId: req.params.projectId,
        ownerId: req.user.id,
      });
      res.status(200).json(result);
    },
  };
}
