import Project from "../models/Project.js";
import Task from "../models/Task.js";

export function createProjectService({ ProjectModel = Project, TaskModel = Task } = {}) {
  async function findOwnedProject(projectId, ownerId) {
    const project = await ProjectModel.findOne({ _id: projectId, owner: ownerId });
    if (!project) {
      const error = new Error("Project not found");
      error.statusCode = 404;
      throw error;
    }
    return project;
  }

  function normalizedDescription(description) {
    return description?.trim() ?? "";
  }

  function duplicateError() {
    const error = new Error("A project with this name already exists");
    error.statusCode = 409;
    return error;
  }

  return {
    async listProjects({ ownerId }) {
      return ProjectModel.find({ owner: ownerId }).sort({ createdAt: -1 });
    },

    async getProject({ projectId, ownerId }) {
      return findOwnedProject(projectId, ownerId);
    },

    async createProject({ ownerId, name, description = "" }) {
      const normalizedName = name.trim();
      const existing = await ProjectModel.findOne({
        owner: ownerId,
        name: new RegExp(`^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (existing) throw duplicateError();

      try {
        return await ProjectModel.create({
          name: normalizedName,
          description: normalizedDescription(description),
          owner: ownerId,
        });
      } catch (error) {
        if (error.code === 11000) throw duplicateError();
        throw error;
      }
    },

    async updateProject({ projectId, ownerId, name, description }) {
      const project = await findOwnedProject(projectId, ownerId);
      if (name !== undefined) {
        const normalizedName = name.trim();
        const existing = await ProjectModel.findOne({
          _id: { $ne: projectId },
          owner: ownerId,
          name: new RegExp(`^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        });
        if (existing) throw duplicateError();
        project.name = normalizedName;
      }
      if (description !== undefined) {
        project.description = normalizedDescription(description);
      }
      await project.save();
      return project;
    },

    async deleteProject({ projectId, ownerId }) {
      const project = await findOwnedProject(projectId, ownerId);
      const taskCount = await TaskModel.countDocuments({ project: projectId });
      if (taskCount > 0) {
        const error = new Error("Project cannot be deleted because tasks use it");
        error.statusCode = 409;
        throw error;
      }
      await ProjectModel.deleteOne({ _id: project._id });
      return { id: project._id.toString(), deleted: true };
    },
  };
}

export const projectService = createProjectService();
