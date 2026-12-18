const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  createTeamSchema,
  updateTeamSchema,
  listTeamsSchema,
  teamIdParamSchema,
  addTeamMemberSchema,
  removeTeamMemberSchema,
} = require('../validators/team.validator');
const teamController = require('../controllers/team.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(listTeamsSchema), teamController.listTeams);
router.get('/:id', validate(teamIdParamSchema), teamController.getTeamById);
router.post('/', requireManager, validate(createTeamSchema), teamController.createTeam);
router.patch('/:id', requireManager, validate(updateTeamSchema), teamController.updateTeam);
router.post('/:id/members', requireManager, validate(addTeamMemberSchema), teamController.addMember);
router.delete(
  '/:id/members/:userId',
  requireManager,
  validate(removeTeamMemberSchema),
  teamController.removeMember
);

module.exports = router;
