const AppError = require('../utils/AppError');

const activeStores = new Set();

/**
 * Zero-dependency fixed-window IP rate limiter middleware.
 * Uses req.ip (respecting Express `trust proxy`).
 *
 * @param {object} options
 * @param {number|function(): number} options.windowMs
 * @param {number|function(): number} options.max
 * @param {string} [options.code='RATE_LIMITED']
 * @param {string} [options.message='Too many requests. Please try again later.']
 * @param {string} [options.keyPrefix='rl']
 */
function createRateLimiter({
  windowMs,
  max,
  code = 'RATE_LIMITED',
  message = 'Too many requests. Please try again later.',
  keyPrefix = 'rl',
}) {
  const store = new Map();
  activeStores.add(store);

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }, 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const resolvedWindowMs = Math.max(
      1000,
      Number(typeof windowMs === 'function' ? windowMs() : windowMs) || 15 * 60 * 1000
    );
    const resolvedMax = Math.max(1, Number(typeof max === 'function' ? max() : max) || 20);
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${clientIp}`;
    const now = Date.now();

    let entry = store.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + resolvedWindowMs };
      store.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, resolvedMax - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(resolvedMax));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > resolvedMax) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return next(new AppError(message, 429, code));
    }

    return next();
  };
}

/**
 * Clear all in-memory rate-limit counters (intended for deterministic automated tests).
 */
function resetAllRateLimiters() {
  for (const store of activeStores) {
    store.clear();
  }
}

module.exports = {
  createRateLimiter,
  resetAllRateLimiters,
};
