const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const taskService = require('../services/task.service');

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.params.projectId, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: { task },
  });
});

const listProjectTasks = asyncHandler(async (req, res) => {
  const { tasks, pagination } = await taskService.listProjectTasks(
    req.params.projectId,
    req.user.id,
    req.query
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tasks retrieved successfully',
    data: { tasks },
    meta: { pagination },
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task retrieved successfully',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task updated successfully',
    data: { task },
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskStatus(req.params.id, req.user.id, req.body.status);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task status updated successfully',
    data: { task },
  });
});

const assignTask = asyncHandler(async (req, res) => {
  const task = await taskService.assignTask(req.params.id, req.user.id, req.body.assignee);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task assignment updated successfully',
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task deleted successfully',
    data: null,
  });
});

module.exports = {
  createTask,
  listProjectTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  assignTask,
  deleteTask,
};
