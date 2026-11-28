const express = require('express');
const router = express.Router();
const authRoutes = require('./authRoutes');
const configRoutes = require('./configRoutes');
const onboardingRoutes = require('./onboardingRoutes');
const customerRoutes = require('./customerRoutes');
const assetRoutes = require('./assetRoutes');
const serviceRequestRoutes = require('./serviceRequestRoutes');
const jobRoutes = require('./jobRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const technicianRoutes = require('./technicianRoutes');
const invoiceRoutes = require('./invoiceRoutes');
const paymentRoutes = require('./paymentRoutes');
const techniciansRoutes = require('./techniciansRoutes');
const userRoutes = require('./userRoutes');
const quotationRoutes = require('./quotationRoutes');
const notificationRoutes = require('./notificationRoutes');
const templateRoutes = require('./templateRoutes');
const automationRuleRoutes = require('./automationRuleRoutes');
const warrantyRoutes = require('./warrantyRoutes');
const amcRoutes = require('./amcRoutes');
const subscriptionRoutes = require('./subscriptionRoutes');
const platformRoutes = require('./platformRoutes');
const customerPortalRoutes = require('./customerPortalRoutes');
const marketplaceRoutes = require('./marketplaceRoutes');
const partRoutes = require('./partRoutes');
const expenseRoutes = require('./expenseRoutes');
const ratingRoutes = require('./ratingRoutes');
const reportRoutes = require('./reportRoutes');
const organizationRoutes = require('./organizationRoutes');
const whatsappRoutes = require('./whatsappRoutes');
const whatsappWebhookRoutes = require('./whatsappWebhookRoutes');

router.use('/auth', authRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/customer', customerPortalRoutes);
router.use('/config', configRoutes);
router.use('/onboarding', onboardingRoutes);
router.use('/organizations', organizationRoutes);
router.use('/whatsapp', whatsappRoutes);
router.use('/webhooks/whatsapp', whatsappWebhookRoutes);
router.use('/customers', customerRoutes);
router.use('/assets', assetRoutes);
router.use('/service-requests', serviceRequestRoutes);
router.use('/jobs', jobRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/technician', technicianRoutes);
router.use('/technicians', techniciansRoutes);
router.use('/users', userRoutes);
router.use('/quotations', quotationRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/payments', paymentRoutes);
router.use('/parts', partRoutes);
router.use('/expenses', expenseRoutes);
router.use('/ratings', ratingRoutes);
router.use('/reports', reportRoutes);

router.use('/', notificationRoutes);
router.use('/', templateRoutes);
router.use('/', automationRuleRoutes);
router.use('/', warrantyRoutes);
router.use('/', amcRoutes);

router.use('/', subscriptionRoutes);
router.use('/platform', platformRoutes);

router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: 'v1',
    });
});

module.exports = router;