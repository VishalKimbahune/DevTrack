const express = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth.middleware');
const {
  registerSchema,
  loginSchema,
  activateAccountSchema,
} = require('../validators/auth.validator');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.post('/activate', validate(activateAccountSchema), authController.activate);
router.get('/me', authenticate, authController.getMe);

module.exports = router;
