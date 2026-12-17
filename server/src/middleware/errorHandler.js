const { env } = require('../config/env');

function normalizeError(err) {
  if (err.isOperational) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return {
      statusCode: 400,
      code: 'MONGOOSE_VALIDATION_ERROR',
      message: 'Validation failed',
      details,
    };
  }

  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid value for ${err.path}`,
      details: null,
    };
  }

  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    return {
      statusCode: 409,
      code: 'DUPLICATE_RESOURCE',
      message: fields.length > 0 ? `Duplicate value for ${fields.join(', ')}` : 'Duplicate resource',
      details: fields,
    };
  }

  if (err.name === 'JsonWebTokenError') {
    return {
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Invalid authentication token',
      details: null,
    };
  }

  if (err.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Authentication token has expired',
      details: null,
    };
  }

  return {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.nodeEnv === 'production' ? 'Internal server error' : err.message || 'Internal server error',
    details: null,
  };
}

/**
 * Global Express error handling middleware.
 */
function errorHandler(err, _req, res, _next) {
  const normalized = normalizeError(err);

  const response = {
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
    },
  };

  if (normalized.details) {
    response.error.details = normalized.details;
  }

  if (env.nodeEnv === 'development' && err.stack && normalized.statusCode === 500) {
    response.error.stack = err.stack;
  }

  res.status(normalized.statusCode).json(response);
}

module.exports = errorHandler;
