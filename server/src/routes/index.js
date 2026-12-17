const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const projectRoutes = require('./project.routes');
const { projectTaskRouter, taskRouter } = require('./task.routes');
const { projectIssueRouter, issueRouter } = require('./issue.routes');
const dashboardRoutes = require('./dashboard.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/projects/:projectId/tasks', projectTaskRouter);
router.use('/projects/:projectId/issues', projectIssueRouter);
router.use('/projects', projectRoutes);
router.use('/tasks', taskRouter);
router.use('/issues', issueRouter);

module.exports = router;
