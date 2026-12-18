const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const teamService = require('../services/team.service');

const listTeams = asyncHandler(async (req, res) => {
  const teams = await teamService.listTeams(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Teams retrieved successfully',
    data: { teams },
  });
});

const getTeamById = asyncHandler(async (req, res) => {
  const team = await teamService.getTeamById(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team retrieved successfully',
    data: { team },
  });
});

const createTeam = asyncHandler(async (req, res) => {
  const team = await teamService.createTeam(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Team created successfully',
    data: { team },
  });
});

const updateTeam = asyncHandler(async (req, res) => {
  const team = await teamService.updateTeam(req.params.id, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team updated successfully',
    data: { team },
  });
});

const addMember = asyncHandler(async (req, res) => {
  const team = await teamService.addTeamMember(req.params.id, req.user.id, req.body.userId);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team member added successfully',
    data: { team },
  });
});

const removeMember = asyncHandler(async (req, res) => {
  const team = await teamService.removeTeamMember(
    req.params.id,
    req.user.id,
    req.params.userId
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Team member removed successfully',
    data: { team },
  });
});

module.exports = {
  listTeams,
  getTeamById,
  createTeam,
  updateTeam,
  addMember,
  removeMember,
};
