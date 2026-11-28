const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const assetController = require('../controllers/assetController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { createCustomerValidator, updateCustomerValidator } = require('../validators/customerValidators');
const { createAssetValidator } = require('../validators/assetValidators');

router.use(authenticate);
router.use(requireRole('OWNER', 'ADMIN', 'DISPATCHER'));

router.get('/', customerController.list);
router.post('/', validate(createCustomerValidator), customerController.create);
router.get('/:id', customerController.getById);
router.put('/:id', validate(updateCustomerValidator), customerController.update);
router.delete('/:id', customerController.archive);

router.get('/:id/communications', customerController.getCommunications);

router.post('/:id/portal-account', customerController.createPortalAccount);
router.patch('/:id/portal-account/status', customerController.updatePortalAccountStatus);

router.get('/:customerId/assets', assetController.listByCustomer);
router.post('/:customerId/assets', validate(createAssetValidator), assetController.create);

module.exports = router;