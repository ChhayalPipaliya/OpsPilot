const express = require('express');
const router = express.Router();
const organizationController = require('../controllers/organizationController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { updateServiceAreaValidator } = require('../validators/organizationValidators');

router.use(authenticate);

router.get('/service-area', requireRole('OWNER', 'ADMIN'), organizationController.getServiceArea);
router.patch('/service-area', requireRole('OWNER', 'ADMIN'), validate(updateServiceAreaValidator), organizationController.updateServiceArea);

module.exports = router;