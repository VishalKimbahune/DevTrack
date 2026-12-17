const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const dashboardService = require('../services/dashboard.service');

const getOverview = asyncHandler(async (req, res) => {
  const overview = await dashboardService.getOverviewStats(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dashboard overview retrieved successfully',
    data: { overview },
  });
});

const getProjectsStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getProjectStats(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project statistics retrieved successfully',
    data: stats,
  });
});

const getTasksStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getTaskStats(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task statistics retrieved successfully',
    data: stats,
  });
});

const getIssuesStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getIssueStats(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue statistics retrieved successfully',
    data: stats,
  });
});

const getActivity = asyncHandler(async (req, res) => {
  const activities = await dashboardService.getRecentActivity(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Recent activity retrieved successfully',
    data: { activities },
  });
});

module.exports = {
  getOverview,
  getProjectsStats,
  getTasksStats,
  getIssuesStats,
  getActivity,
};
