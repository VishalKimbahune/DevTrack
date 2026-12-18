const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const employeeService = require('../services/employee.service');

const listEmployees = asyncHandler(async (req, res) => {
  const { employees, pagination } = await employeeService.listEmployees(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Employees retrieved successfully',
    data: { employees },
    meta: { pagination },
  });
});

const getEmployeeProfile = asyncHandler(async (req, res) => {
  const profile = await employeeService.getEmployeeProfile(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Employee profile retrieved successfully',
    data: profile,
  });
});

const inviteEmployee = asyncHandler(async (req, res) => {
  const result = await employeeService.inviteEmployee(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Employee invited successfully',
    data: result,
  });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(req.params.id, req.user, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Employee updated successfully',
    data: { employee },
  });
});

const updateEmployeeStatus = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployeeStatus(
    req.params.id,
    req.user.id,
    req.body.employmentStatus
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Employee status updated successfully',
    data: { employee },
  });
});

const updateEmployeeRole = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployeeRole(
    req.params.id,
    req.user.id,
    req.body.role
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Employee role updated successfully',
    data: { employee },
  });
});

module.exports = {
  listEmployees,
  getEmployeeProfile,
  inviteEmployee,
  updateEmployee,
  updateEmployeeStatus,
  updateEmployeeRole,
};
