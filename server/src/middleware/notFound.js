const AppError = require('../utils/AppError');

/**
 * Forward unmatched routes to the centralized error handler as 404 errors.
 */
function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

module.exports = notFound;
