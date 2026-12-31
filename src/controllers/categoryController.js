export function createCategoryController(service) {
  return {
    async list(req, res) {
      const categories = await service.listCategories({ userId: req.user.id });
      res.status(200).json({ categories });
    },
    async create(req, res) {
      const category = await service.createCategory({ userId: req.user.id, name: req.body.name });
      res.status(201).json({ category });
    },
    async update(req, res) {
      const category = await service.updateCategory({
        categoryId: req.params.categoryId,
        userId: req.user.id,
        name: req.body.name,
      });
      res.status(200).json({ category });
    },
    async remove(req, res) {
      const result = await service.deleteCategory({
        categoryId: req.params.categoryId,
        userId: req.user.id,
      });
      res.status(200).json(result);
    },
  };
}