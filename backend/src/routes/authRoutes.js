const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const { loginLimiter, registerLimiter, forgotPasswordLimiter, resetPasswordLimiter, demoLoginLimiter } = require('../middleware/rateLimiter');
const { registerValidator, loginValidator, forgotPasswordValidator, resetPasswordValidator, demoLoginValidator } = require('../validators/authValidators');

router.post('/register', registerLimiter, validate(registerValidator), authController.register);
router.post('/login', loginLimiter, validate(loginValidator), authController.login);
router.get('/demo-config', authController.getDemoConfig);
router.post('/demo-login', demoLoginLimiter, validate(demoLoginValidator), authController.demoLogin);
router.post('/platform-demo-login', demoLoginLimiter, authController.platformDemoLogin);
router.post('/logout', authController.logout);
router.post('/forgot-password', forgotPasswordLimiter, validate(forgotPasswordValidator), authController.forgotPassword);
router.post('/reset-password', resetPasswordLimiter, validate(resetPasswordValidator), authController.resetPassword);
router.post('/refresh', authController.refresh);
router.get('/me', authenticate, authController.me);

module.exports = router;