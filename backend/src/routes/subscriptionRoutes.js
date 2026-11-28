const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscriptionController');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/authorize');

router.get('/plans', subscriptionController.getPlans);
router.post('/subscriptions/razorpay/webhook', subscriptionController.handleRazorpayWebhook);

router.get('/subscriptions/current', authenticate, subscriptionController.getCurrentSubscription);
router.post('/subscriptions', authenticate, requirePermission('subscription.manage'), subscriptionController.createSubscription);
router.post('/subscriptions/change-plan', authenticate, requirePermission('subscription.manage'), subscriptionController.changePlan);
router.post('/subscriptions/cancel', authenticate, requirePermission('subscription.manage'), subscriptionController.cancelSubscription);
router.post('/subscriptions/resume', authenticate, requirePermission('subscription.manage'), subscriptionController.resumeSubscription);

router.get('/subscription/usage', authenticate, subscriptionController.getUsage);
router.get('/subscription/entitlements', authenticate, subscriptionController.getEntitlements);

router.get('/subscription/payments', authenticate, requirePermission('subscription.manage'), subscriptionController.getPayments);
router.get('/subscription/invoices', authenticate, requirePermission('subscription.manage'), subscriptionController.getInvoices);

router.post('/subscriptions/demo/simulate-payment', authenticate, requirePermission('subscription.manage'), subscriptionController.simulateDemoPayment);

module.exports = router;
