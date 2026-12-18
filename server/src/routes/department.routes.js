const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentIdParamSchema,
} = require('../validators/department.validator');
const departmentController = require('../controllers/department.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', departmentController.listDepartments);
router.get('/:id', validate(departmentIdParamSchema), departmentController.getDepartmentById);
router.post('/', requireManager, validate(createDepartmentSchema), departmentController.createDepartment);
router.patch('/:id', requireManager, validate(updateDepartmentSchema), departmentController.updateDepartment);

module.exports = router;
