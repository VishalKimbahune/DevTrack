const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getJwtConfig } = require('../services/auth.service');

/**
 * Verify Bearer JWT token and attach safe authenticated user to req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication token is required', 401, 'AUTH_TOKEN_MISSING');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is required', 401, 'AUTH_TOKEN_MISSING');
  }

  const { secret } = getJwtConfig();

  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Authentication token has expired', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
  }

  if (!decoded || !decoded.sub) {
    throw new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError('Authenticated user no longer exists', 401, 'INVALID_TOKEN');
  }

  if (user.accountStatus === 'invited') {
    throw new AppError('Account activation is required before accessing DevTrack', 403, 'ACCOUNT_NOT_ACTIVATED');
  }

  if (user.accountStatus === 'inactive' || user.employmentStatus === 'inactive') {
    throw new AppError('Your account is inactive. Please contact a manager.', 403, 'ACCOUNT_INACTIVE');
  }

  req.user = user.toSafeObject();
  return next();
});

/**
 * Restrict route access to users matching one of the allowed roles.
 * @param {...string} allowedRoles
 */
function authorize(...allowedRoles) {
  return function authorizeMiddleware(req, _res, next) {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'AUTH_TOKEN_MISSING'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions for this action', 403, 'FORBIDDEN'));
    }

    return next();
  };
}

const requireManager = authorize('MANAGER');

module.exports = {
  authenticate,
  authorize,
  requireManager,
};
