const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.post('/register', authLimiter, validateBody(authController.registerSchema), authController.register);
router.post('/login', authLimiter, validateBody(authController.loginSchema), authController.login);
router.get('/me', authenticate, authController.getMe);
router.put('/profile', authenticate, validateBody(authController.updateProfileSchema), authController.updateProfile);

module.exports = router;
