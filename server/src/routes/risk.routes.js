const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  listAccessibleRisksSchema,
  listProjectRisksSchema,
  createRiskSchema,
  riskIdParamSchema,
  updateRiskSchema,
  updateRiskStatusSchema,
  assignRiskSchema,
  createRiskCommentSchema,
} = require('../validators/risk.validator');
const riskController = require('../controllers/risk.controller');

const projectRiskRouter = express.Router({ mergeParams: true });
projectRiskRouter.use(authenticate);
projectRiskRouter.get('/', validate(listProjectRisksSchema), riskController.listProjectRisks);
projectRiskRouter.post('/', validate(createRiskSchema), riskController.createRisk);

const riskRouter = express.Router();
riskRouter.use(authenticate);
riskRouter.get('/', validate(listAccessibleRisksSchema), riskController.listAccessibleRisks);
riskRouter.get('/:id', validate(riskIdParamSchema), riskController.getRiskById);
riskRouter.patch('/:id', validate(updateRiskSchema), riskController.updateRisk);
riskRouter.patch('/:id/status', validate(updateRiskStatusSchema), riskController.updateRiskStatus);
riskRouter.patch('/:id/assign', requireManager, validate(assignRiskSchema), riskController.assignRisk);
riskRouter.delete('/:id', requireManager, validate(riskIdParamSchema), riskController.deleteRisk);
riskRouter.get('/:id/comments', validate(riskIdParamSchema), riskController.listComments);
riskRouter.post('/:id/comments', validate(createRiskCommentSchema), riskController.addComment);

module.exports = {
  projectRiskRouter,
  riskRouter,
};
