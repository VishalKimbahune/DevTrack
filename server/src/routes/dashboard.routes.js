const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const dashboardController = require('../controllers/dashboard.controller');

const router = express.Router();

router.use(authenticate);

router.get('/overview', dashboardController.getOverview);
router.get('/projects', dashboardController.getProjectsStats);
router.get('/tasks', dashboardController.getTasksStats);
router.get('/issues', dashboardController.getIssuesStats);
router.get('/activity', dashboardController.getActivity);

module.exports = router;
