const AppError = require('../utils/AppError');

/**
 * Validate request parts (body, query, params) against Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
function validate(schemas = {}) {
  return function validateMiddleware(req, _res, next) {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          errors.push({
            location: target,
            field: issue.path.join('.') || target,
            message: issue.message,
          });
        }
      } else {
        req[target] = parsed.data;
      }
    }

    if (errors.length > 0) {
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', errors));
    }

    return next();
  };
}

module.exports = validate;
