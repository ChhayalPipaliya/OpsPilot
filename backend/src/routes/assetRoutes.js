const express = require('express');
const router = express.Router();
const assetController = require('../controllers/assetController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { updateAssetValidator } = require('../validators/assetValidators');

router.use(authenticate);

const technicianController = require('../controllers/technicianController');
router.get('/:id/passport', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.getAssetPassport);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), assetController.getById);

router.put('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(updateAssetValidator), assetController.update);
router.delete('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), assetController.archive);

module.exports = router;