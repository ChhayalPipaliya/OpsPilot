const express = require('express');
const router = express.Router();
const onboardingController = require('../controllers/onboardingController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { updateBusinessValidator, updateBusinessTypeValidator, updateServicesValidator, updateSettingsValidator } = require('../validators/onboardingValidators');

router.use(authenticate);
router.use(requireRole('OWNER'));

router.get('/', onboardingController.getStatus);
router.put('/business', validate(updateBusinessValidator), onboardingController.updateBusiness);
router.put('/business-type', validate(updateBusinessTypeValidator), onboardingController.updateBusinessType);
router.get('/services', onboardingController.getServices);
router.put('/services', validate(updateServicesValidator), onboardingController.updateServices);
router.put('/settings', validate(updateSettingsValidator), onboardingController.updateSettings);
router.post('/complete', onboardingController.complete);

module.exports = router;