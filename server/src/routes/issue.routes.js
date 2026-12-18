const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  createIssueSchema,
  listIssuesSchema,
  issueIdParamSchema,
  updateIssueSchema,
  updateIssueStatusSchema,
  assignIssueSchema,
  createCommentSchema,
} = require('../validators/issue.validator');
const issueController = require('../controllers/issue.controller');

const projectIssueRouter = express.Router({ mergeParams: true });
projectIssueRouter.use(authenticate);
projectIssueRouter.post('/', validate(createIssueSchema), issueController.createIssue);
projectIssueRouter.get('/', validate(listIssuesSchema), issueController.listProjectIssues);

const issueRouter = express.Router();
issueRouter.use(authenticate);
issueRouter.get('/:id', validate(issueIdParamSchema), issueController.getIssueById);
issueRouter.patch('/:id', validate(updateIssueSchema), issueController.updateIssue);
issueRouter.delete('/:id', validate(issueIdParamSchema), issueController.deleteIssue);
issueRouter.patch('/:id/status', validate(updateIssueStatusSchema), issueController.updateIssueStatus);
issueRouter.patch('/:id/assign', requireManager, validate(assignIssueSchema), issueController.assignIssue);
issueRouter.post('/:id/comments', validate(createCommentSchema), issueController.addComment);
issueRouter.get('/:id/comments', validate(issueIdParamSchema), issueController.listComments);

module.exports = {
  projectIssueRouter,
  issueRouter,
};
