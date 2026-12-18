const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const riskService = require('../services/risk.service');

const listAccessibleRisks = asyncHandler(async (req, res) => {
  const { risks, pagination } = await riskService.listAccessibleRisks(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risks retrieved successfully',
    data: { risks },
    meta: { pagination },
  });
});

const listProjectRisks = asyncHandler(async (req, res) => {
  const { risks, pagination } = await riskService.listProjectRisks(
    req.params.projectId,
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project risks retrieved successfully',
    data: { risks },
    meta: { pagination },
  });
});

const createRisk = asyncHandler(async (req, res) => {
  const risk = await riskService.createRisk(req.params.projectId, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Risk reported successfully',
    data: { risk },
  });
});

const getRiskById = asyncHandler(async (req, res) => {
  const risk = await riskService.getRiskById(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risk retrieved successfully',
    data: { risk },
  });
});

const updateRisk = asyncHandler(async (req, res) => {
  const risk = await riskService.updateRisk(req.params.id, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risk updated successfully',
    data: { risk },
  });
});

const updateRiskStatus = asyncHandler(async (req, res) => {
  const risk = await riskService.updateRiskStatus(req.params.id, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risk status updated successfully',
    data: { risk },
  });
});

const assignRisk = asyncHandler(async (req, res) => {
  const risk = await riskService.assignRisk(req.params.id, req.user.id, req.body.owner);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risk owner assigned successfully',
    data: { risk },
  });
});

const deleteRisk = asyncHandler(async (req, res) => {
  await riskService.deleteRisk(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Risk deleted successfully',
    data: null,
  });
});

const addComment = asyncHandler(async (req, res) => {
  const comment = await riskService.addRiskComment(req.params.id, req.user.id, req.body.content);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Comment added successfully',
    data: { comment },
  });
});

const listComments = asyncHandler(async (req, res) => {
  const comments = await riskService.listRiskComments(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Comments retrieved successfully',
    data: { comments },
  });
});

module.exports = {
  listAccessibleRisks,
  listProjectRisks,
  createRisk,
  getRiskById,
  updateRisk,
  updateRiskStatus,
  assignRisk,
  deleteRisk,
  addComment,
  listComments,
};
