const express = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth.middleware');
const { createRateLimiter } = require('../middleware/rateLimit');
const { env } = require('../config/env');
const {
  registerSchema,
  loginSchema,
  activateAccountSchema,
} = require('../validators/auth.validator');
const authController = require('../controllers/auth.controller');

const router = express.Router();

const getWindowMs = () => Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || env.authRateLimitWindowMs);
const getMaxRequests = () => Number(process.env.AUTH_RATE_LIMIT_MAX || env.authRateLimitMax);

const loginLimiter = createRateLimiter({
  keyPrefix: 'auth-login',
  windowMs: getWindowMs,
  max: getMaxRequests,
  code: 'RATE_LIMITED',
  message: 'Too many login attempts. Please try again later.',
});

const registerLimiter = createRateLimiter({
  keyPrefix: 'auth-register',
  windowMs: getWindowMs,
  max: getMaxRequests,
  code: 'RATE_LIMITED',
  message: 'Too many registration attempts. Please try again later.',
});

const activateLimiter = createRateLimiter({
  keyPrefix: 'auth-activate',
  windowMs: getWindowMs,
  max: getMaxRequests,
  code: 'RATE_LIMITED',
  message: 'Too many activation attempts. Please try again later.',
});

router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/activate', activateLimiter, validate(activateAccountSchema), authController.activate);
router.get('/me', authenticate, authController.getMe);

module.exports = router;
