const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  createProjectSchema,
  updateProjectSchema,
  projectIdParamSchema,
  listProjectsSchema,
  addMemberSchema,
  removeMemberSchema,
} = require('../validators/project.validator');
const projectController = require('../controllers/project.controller');

const router = express.Router();

router.use(authenticate);

router.post('/', requireManager, validate(createProjectSchema), projectController.createProject);
router.get('/', validate(listProjectsSchema), projectController.listProjects);
router.get('/:id', validate(projectIdParamSchema), projectController.getProjectById);
router.patch('/:id', requireManager, validate(updateProjectSchema), projectController.updateProject);
router.delete('/:id', requireManager, validate(projectIdParamSchema), projectController.deleteProject);
router.post('/:id/members', requireManager, validate(addMemberSchema), projectController.addMember);
router.delete(
  '/:id/members/:userId',
  requireManager,
  validate(removeMemberSchema),
  projectController.removeMember
);

module.exports = router;
