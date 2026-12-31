export function createAdminController(service) {
  return {
    async listUsers(req, res) {
      res.status(200).json(await service.listUsers({ query: req.query }));
    },
    async getUser(req, res) {
      const user = await service.getUser({ userId: req.params.userId });
      res.status(200).json({ user });
    },
    async setUserActive(req, res) {
      const user = await service.setUserActive({
        userId: req.params.userId,
        isActive: req.body.isActive,
      });
      res.status(200).json({ user });
    },
    async stats(req, res) {
      const stats = await service.getPlatformStats();
      res.status(200).json({ stats });
    },
    async listTasks(req, res) {
      res.status(200).json(await service.listTasks({ query: req.query }));
    },
    async invalidResources(req, res) {
      const resources = await service.listInvalidResources();
      res.status(200).json({ resources });
    },
    async deleteInvalidResource(req, res) {
      const result = await service.deleteInvalidResource({
        resourceType: req.params.resourceType,
        resourceId: req.params.resourceId,
      });
      res.status(200).json(result);
    },
  };
}
