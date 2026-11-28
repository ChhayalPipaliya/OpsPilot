const express = require('express');
const router = express.Router();
const partController = require('../controllers/partController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { requireActiveSubscription, requireFeature } = require('../middleware/subscriptionAccessMiddleware');

router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/parts-consumption', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), requireFeature('inventory_enabled'), partController.getConsumptionReport);

module.exports = router;