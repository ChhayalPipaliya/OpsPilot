const express = require('express');
const router = express.Router();
const partController = require('../controllers/partController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { requireActiveSubscription, requireFeature, enforcePlanLimit } = require('../middleware/subscriptionAccessMiddleware');
const validate = require('../middleware/validate');
const { createPartValidator, updatePartValidator, restockPartValidator, adjustPartValidator} = require('../validators/partValidators');

router.use(authenticate);

const checkInventorySubscription = [requireActiveSubscription, requireFeature('inventory_enabled')];

router.get('/low-stock', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), ...checkInventorySubscription, partController.getLowStock);
router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), ...checkInventorySubscription, partController.list);
router.get('/:id/movements', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), ...checkInventorySubscription, partController.getMovements);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), ...checkInventorySubscription, partController.getById);

router.post('/', requireRole('OWNER', 'ADMIN'), ...checkInventorySubscription, enforcePlanLimit('max_parts', 1), validate(createPartValidator), partController.create);
router.put('/:id', requireRole('OWNER', 'ADMIN'), ...checkInventorySubscription, validate(updatePartValidator), partController.update);
router.delete('/:id', requireRole('OWNER', 'ADMIN'), ...checkInventorySubscription, partController.delete);
router.post('/:id/restock', requireRole('OWNER', 'ADMIN'), ...checkInventorySubscription, validate(restockPartValidator), partController.restock);
router.post('/:id/adjust', requireRole('OWNER', 'ADMIN'), ...checkInventorySubscription, validate(adjustPartValidator), partController.adjust);

module.exports = router;