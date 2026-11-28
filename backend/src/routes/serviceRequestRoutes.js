const express = require('express');
const router = express.Router();
const serviceRequestController = require('../controllers/serviceRequestController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { publicApiLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { createServiceRequestValidator, updateServiceRequestValidator, convertToJobValidator} = require('../validators/serviceRequestValidators');

router.use(authenticate);

router.get('/check-area', publicApiLimiter, requireRole('CUSTOMER', 'OWNER', 'ADMIN', 'DISPATCHER'), serviceRequestController.checkArea);

router.use(requireRole('OWNER', 'ADMIN', 'DISPATCHER'));

router.get('/', serviceRequestController.list);
router.post('/', validate(createServiceRequestValidator), serviceRequestController.create);
router.get('/:id', serviceRequestController.getById);
router.put('/:id', validate(updateServiceRequestValidator), serviceRequestController.update);
router.post('/:id/decline', serviceRequestController.decline);
router.post('/:id/convert-to-job', validate(convertToJobValidator), serviceRequestController.convertToJob);

module.exports = router;