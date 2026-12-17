const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const projectService = require('../services/project.service');

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project created successfully',
    data: { project },
  });
});

const listProjects = asyncHandler(async (req, res) => {
  const { projects, pagination } = await projectService.listProjects(req.user.id, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Projects retrieved successfully',
    data: { projects },
    meta: { pagination },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project retrieved successfully',
    data: { project },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project updated successfully',
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project deleted successfully',
    data: null,
  });
});

const addMember = asyncHandler(async (req, res) => {
  const project = await projectService.addProjectMember(req.params.id, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Member added successfully',
    data: { project },
  });
});

const removeMember = asyncHandler(async (req, res) => {
  const project = await projectService.removeProjectMember(
    req.params.id,
    req.user.id,
    req.params.userId
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Member removed successfully',
    data: { project },
  });
});

module.exports = {
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
};
