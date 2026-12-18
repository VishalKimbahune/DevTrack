const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const milestoneService = require('../services/milestone.service');

const listAccessibleMilestones = asyncHandler(async (req, res) => {
  const { milestones, pagination } = await milestoneService.listAccessibleMilestones(
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Milestones retrieved successfully',
    data: { milestones },
    meta: { pagination },
  });
});

const listProjectMilestones = asyncHandler(async (req, res) => {
  const { milestones, pagination } = await milestoneService.listProjectMilestones(
    req.params.projectId,
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project milestones retrieved successfully',
    data: { milestones },
    meta: { pagination },
  });
});

const createMilestone = asyncHandler(async (req, res) => {
  const milestone = await milestoneService.createMilestone(
    req.params.projectId,
    req.user.id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Milestone created successfully',
    data: { milestone },
  });
});

const getMilestoneById = asyncHandler(async (req, res) => {
  const milestone = await milestoneService.getMilestoneById(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Milestone retrieved successfully',
    data: { milestone },
  });
});

const updateMilestone = asyncHandler(async (req, res) => {
  const milestone = await milestoneService.updateMilestone(req.params.id, req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Milestone updated successfully',
    data: { milestone },
  });
});

const updateMilestoneTasks = asyncHandler(async (req, res) => {
  const milestone = await milestoneService.updateMilestoneTasks(
    req.params.id,
    req.user.id,
    req.body.linkedTasks
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Milestone tasks updated successfully',
    data: { milestone },
  });
});

const deleteMilestone = asyncHandler(async (req, res) => {
  await milestoneService.deleteMilestone(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Milestone deleted successfully',
    data: null,
  });
});

module.exports = {
  listAccessibleMilestones,
  listProjectMilestones,
  createMilestone,
  getMilestoneById,
  updateMilestone,
  updateMilestoneTasks,
  deleteMilestone,
};
