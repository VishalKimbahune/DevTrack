const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  listEmployeesSchema,
  employeeIdParamSchema,
  inviteEmployeeSchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
  updateEmployeeRoleSchema,
} = require('../validators/employee.validator');
const employeeController = require('../controllers/employee.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(listEmployeesSchema), employeeController.listEmployees);
router.get('/:id', validate(employeeIdParamSchema), employeeController.getEmployeeProfile);
router.post('/invite', requireManager, validate(inviteEmployeeSchema), employeeController.inviteEmployee);
router.patch('/:id', validate(updateEmployeeSchema), employeeController.updateEmployee);
router.patch(
  '/:id/status',
  requireManager,
  validate(updateEmployeeStatusSchema),
  employeeController.updateEmployeeStatus
);
router.patch(
  '/:id/role',
  requireManager,
  validate(updateEmployeeRoleSchema),
  employeeController.updateEmployeeRole
);

module.exports = router;
