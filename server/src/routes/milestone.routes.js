const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  listAccessibleMilestonesSchema,
  listProjectMilestonesSchema,
  createMilestoneSchema,
  milestoneIdParamSchema,
  updateMilestoneSchema,
  updateMilestoneTasksSchema,
} = require('../validators/milestone.validator');
const milestoneController = require('../controllers/milestone.controller');

const projectMilestoneRouter = express.Router({ mergeParams: true });
projectMilestoneRouter.use(authenticate);
projectMilestoneRouter.get(
  '/',
  validate(listProjectMilestonesSchema),
  milestoneController.listProjectMilestones
);
projectMilestoneRouter.post(
  '/',
  requireManager,
  validate(createMilestoneSchema),
  milestoneController.createMilestone
);

const milestoneRouter = express.Router();
milestoneRouter.use(authenticate);
milestoneRouter.get(
  '/',
  validate(listAccessibleMilestonesSchema),
  milestoneController.listAccessibleMilestones
);
milestoneRouter.get('/:id', validate(milestoneIdParamSchema), milestoneController.getMilestoneById);
milestoneRouter.patch(
  '/:id',
  requireManager,
  validate(updateMilestoneSchema),
  milestoneController.updateMilestone
);
milestoneRouter.patch(
  '/:id/tasks',
  requireManager,
  validate(updateMilestoneTasksSchema),
  milestoneController.updateMilestoneTasks
);
milestoneRouter.delete(
  '/:id',
  requireManager,
  validate(milestoneIdParamSchema),
  milestoneController.deleteMilestone
);

module.exports = {
  projectMilestoneRouter,
  milestoneRouter,
};
