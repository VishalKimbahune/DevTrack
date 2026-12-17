const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const issueService = require('../services/issue.service');

const createIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.createIssue(req.params.projectId, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Issue reported successfully',
    data: { issue },
  });
});

const listProjectIssues = asyncHandler(async (req, res) => {
  const { issues, pagination } = await issueService.listProjectIssues(
    req.params.projectId,
    req.user.id,
    req.query
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issues retrieved successfully',
    data: { issues },
    meta: { pagination },
  });
});

const getIssueById = asyncHandler(async (req, res) => {
  const issue = await issueService.getIssueById(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue retrieved successfully',
    data: { issue },
  });
});

const updateIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.updateIssue(req.params.id, req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue updated successfully',
    data: { issue },
  });
});

const updateIssueStatus = asyncHandler(async (req, res) => {
  const issue = await issueService.updateIssueStatus(req.params.id, req.user.id, req.body.status);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue status updated successfully',
    data: { issue },
  });
});

const assignIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.assignIssue(req.params.id, req.user.id, req.body.assignee);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue assignment updated successfully',
    data: { issue },
  });
});

const deleteIssue = asyncHandler(async (req, res) => {
  await issueService.deleteIssue(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Issue deleted successfully',
    data: null,
  });
});

const addComment = asyncHandler(async (req, res) => {
  const comment = await issueService.addIssueComment(
    req.params.id,
    req.user.id,
    req.body.content
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Comment added successfully',
    data: { comment },
  });
});

const listComments = asyncHandler(async (req, res) => {
  const comments = await issueService.listIssueComments(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Comments retrieved successfully',
    data: { comments },
  });
});

module.exports = {
  createIssue,
  listProjectIssues,
  getIssueById,
  updateIssue,
  updateIssueStatus,
  assignIssue,
  deleteIssue,
  addComment,
  listComments,
};
