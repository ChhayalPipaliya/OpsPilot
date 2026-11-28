const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

const organizationGatewayController = require('../controllers/organizationGatewayController');
const validate = require('../middleware/validate');
const { saveGatewayValidator, toggleGatewayValidator } = require('../validators/organizationGatewayValidators');

router.post('/webhook/razorpay', paymentController.handleRazorpayWebhook);

router.use(authenticate);

router.get('/gateway', requireRole('OWNER', 'ADMIN', 'ACCOUNTANT'), organizationGatewayController.getGateway);
router.post('/gateway', requireRole('OWNER', 'ADMIN'), validate(saveGatewayValidator), organizationGatewayController.saveGateway);
router.post('/gateway/verify', requireRole('OWNER', 'ADMIN'), organizationGatewayController.verifyGateway);
router.patch('/gateway/status', requireRole('OWNER', 'ADMIN'), validate(toggleGatewayValidator), organizationGatewayController.toggleStatus);

router.post('/razorpay/order', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), paymentController.createRazorpayOrder);
router.post('/razorpay/verify', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), paymentController.verifyClientPayment);

router.post('/cash', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), paymentController.recordCashPayment);

router.get('/:id/receipt', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), paymentController.getReceipt);

router.get('/reconciliation/summary', requireRole('OWNER', 'ADMIN', 'ACCOUNTANT'), paymentController.getReconciliationSummary);

module.exports = router;