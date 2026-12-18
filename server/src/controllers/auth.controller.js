const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const authService = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User registered successfully',
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: result,
  });
});

const activate = asyncHandler(async (req, res) => {
  const result = await authService.activateAccount(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Account activated successfully',
    data: result,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated user retrieved',
    data: { user },
  });
});

module.exports = {
  register,
  login,
  activate,
  getMe,
};
