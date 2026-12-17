const express = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth.middleware');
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

router.post('/', validate(createProjectSchema), projectController.createProject);
router.get('/', validate(listProjectsSchema), projectController.listProjects);
router.get('/:id', validate(projectIdParamSchema), projectController.getProjectById);
router.patch('/:id', validate(updateProjectSchema), projectController.updateProject);
router.delete('/:id', validate(projectIdParamSchema), projectController.deleteProject);
router.post('/:id/members', validate(addMemberSchema), projectController.addMember);
router.delete(
  '/:id/members/:userId',
  validate(removeMemberSchema),
  projectController.removeMember
);

module.exports = router;
