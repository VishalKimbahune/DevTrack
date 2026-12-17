/**
 * Wraps an async Express handler and forwards rejected promises to next().
 * @param {Function} fn - Express route handler or middleware.
 */
function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
