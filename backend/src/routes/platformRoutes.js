const express = require('express');
const router = express.Router();
const platformController = require('../controllers/platformController');
const marketplaceController = require('../controllers/marketplaceController');
const authenticate = require('../middleware/authenticate');
const requirePlatformAdmin = require('../middleware/requirePlatformAdmin');
const validate = require('../middleware/validate');
const { approveProfileValidator } = require('../validators/marketplaceValidators');

router.use(authenticate);
router.use(requirePlatformAdmin);

router.get('/marketplace/profiles', marketplaceController.adminListProfiles);
router.patch('/marketplace/profiles/:id/approval', validate(approveProfileValidator), marketplaceController.adminSetApproval);

router.get('/summary', platformController.getSummary);

router.get('/organizations', platformController.listOrganizations);
router.post('/organizations', platformController.createOrganization);
router.get('/organizations/:id', platformController.getOrganization);
router.get('/organizations/:id/usage', platformController.getOrganizationUsage);
router.post('/organizations/:id/suspend', platformController.suspendOrganization);
router.post('/organizations/:id/reactivate', platformController.reactivateOrganization);
router.post('/organizations/:id/trial-extension', platformController.extendTrial);

router.get('/plans', platformController.listPlans);
router.post('/plans', platformController.createPlan);
router.put('/plans/:id', platformController.updatePlan);
router.post('/plans/:id/deactivate', platformController.deactivatePlan);

router.get('/subscriptions', platformController.listSubscriptions);
router.get('/subscriptions/:id', platformController.getSubscription);

router.get('/usage', platformController.getPlatformUsage);

router.get('/entitlements', platformController.listEntitlements);
router.post('/entitlements', platformController.createEntitlement);
router.put('/entitlements/:id', platformController.updateEntitlement);
router.delete('/entitlements/:id', platformController.deleteEntitlement);

router.post('/organizations/:id/entitlements', platformController.setEntitlements);

router.get('/business-types', platformController.listBusinessTypes);
router.post('/business-types', platformController.createBusinessType);
router.put('/business-types/:id', platformController.updateBusinessType);

router.get('/audit-logs', platformController.getAuditLogs);

router.get('/health', platformController.getPlatformHealth);

router.get('/demo', platformController.getDemoOrganizations);

router.get('/settings', platformController.getPlatformSettings);
router.post('/settings', platformController.updatePlatformSetting);

module.exports = router;