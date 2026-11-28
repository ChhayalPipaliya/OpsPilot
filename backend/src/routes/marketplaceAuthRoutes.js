const express = require('express');
const router = express.Router();
const marketplaceAuthController = require('../controllers/marketplaceAuthController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { registerGlobalCustomerValidator, loginGlobalCustomerValidator, linkAccountValidator, switchTenantValidator} = require('../validators/marketplaceAuthValidators');

router.post('/register', registerLimiter, validate(registerGlobalCustomerValidator), marketplaceAuthController.register);
router.post('/login', loginLimiter, validate(loginGlobalCustomerValidator), marketplaceAuthController.login);
router.get('/me', authenticate, requireRole('GLOBAL_CUSTOMER'), marketplaceAuthController.me);
router.get('/memberships', authenticate, requireRole('GLOBAL_CUSTOMER'), marketplaceAuthController.listMemberships);
router.post('/link-account', authenticate, requireRole('GLOBAL_CUSTOMER'), validate(linkAccountValidator), marketplaceAuthController.linkAccount);
router.post('/switch-tenant', authenticate, requireRole('GLOBAL_CUSTOMER'), validate(switchTenantValidator), marketplaceAuthController.switchTenant);

module.exports = router;