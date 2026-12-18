const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const departmentService = require('../services/department.service');

const listDepartments = asyncHandler(async (_req, res) => {
  const departments = await departmentService.listDepartments();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Departments retrieved successfully',
    data: { departments },
  });
});

const getDepartmentById = asyncHandler(async (req, res) => {
  const result = await departmentService.getDepartmentById(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department retrieved successfully',
    data: result,
  });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Department created successfully',
    data: { department },
  });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.updateDepartment(
    req.params.id,
    req.user.id,
    req.body
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department updated successfully',
    data: { department },
  });
});

module.exports = {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
};
