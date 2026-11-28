const express = require('express');
const router = express.Router();
const customerPortalController = require('../controllers/customerPortalController');
const serviceRequestController = require('../controllers/serviceRequestController');
const technicianController = require('../controllers/technicianController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { loginLimiter, publicApiLimiter } = require('../middleware/rateLimiter');

router.post('/login', loginLimiter, customerPortalController.login);
router.post('/auth/login', loginLimiter, customerPortalController.login);
router.post('/refresh', customerPortalController.refresh);
router.post('/auth/refresh', customerPortalController.refresh);
router.post('/logout', customerPortalController.logout);
router.post('/auth/logout', customerPortalController.logout);

router.get('/check-area', authenticate, requireRole('CUSTOMER'), publicApiLimiter, serviceRequestController.checkArea);
router.get('/service-requests/check-area', authenticate, requireRole('CUSTOMER'), publicApiLimiter, serviceRequestController.checkArea);

router.get('/me', authenticate, requireRole('CUSTOMER'), customerPortalController.me);
router.get('/services', authenticate, requireRole('CUSTOMER'), customerPortalController.getServices);

router.get('/service-requests', authenticate, requireRole('CUSTOMER'), customerPortalController.listRequests);
router.post('/service-requests', authenticate, requireRole('CUSTOMER'), customerPortalController.createRequest);
router.get('/service-requests/:id', authenticate, requireRole('CUSTOMER'), customerPortalController.getRequestById);
router.post('/service-requests/:id/cancel', authenticate, requireRole('CUSTOMER'), customerPortalController.cancelBooking);

router.get('/requests', authenticate, requireRole('CUSTOMER'), customerPortalController.listRequests);
router.post('/requests', authenticate, requireRole('CUSTOMER'), customerPortalController.createRequest);
router.get('/requests/:id', authenticate, requireRole('CUSTOMER'), customerPortalController.getRequestById);
router.post('/requests/:id/cancel', authenticate, requireRole('CUSTOMER'), customerPortalController.cancelBooking);

router.get('/jobs', authenticate, requireRole('CUSTOMER'), customerPortalController.listJobs);
router.get('/jobs/:id', authenticate, requireRole('CUSTOMER'), customerPortalController.getJobById);
router.post('/jobs/:id/cancel', authenticate, requireRole('CUSTOMER'), customerPortalController.cancelBooking);
router.get('/jobs/:id/tracking', authenticate, requireRole('CUSTOMER'), customerPortalController.getJobTracking);
router.get('/jobs/:id/service-report', authenticate, requireRole('CUSTOMER'), technicianController.getServiceReport);
router.get('/history', authenticate, requireRole('CUSTOMER'), customerPortalController.listHistory);

router.get('/quotations', authenticate, requireRole('CUSTOMER'), customerPortalController.listQuotations);
router.get('/quotations/:id', authenticate, requireRole('CUSTOMER'), customerPortalController.getQuotationById);
router.post('/quotations/:id/accept', authenticate, requireRole('CUSTOMER'), customerPortalController.acceptQuotation);
router.post('/quotations/:id/reject', authenticate, requireRole('CUSTOMER'), customerPortalController.rejectQuotation);

router.get('/invoices', authenticate, requireRole('CUSTOMER'), customerPortalController.listInvoices);
router.get('/invoices/:id', authenticate, requireRole('CUSTOMER'), customerPortalController.getInvoiceById);
router.post('/invoices/:id/pay', authenticate, requireRole('CUSTOMER'), customerPortalController.initiateInvoicePayment);
router.post('/invoices/:id/verify-payment', authenticate, requireRole('CUSTOMER'), customerPortalController.verifyInvoicePayment);

router.get('/payments', authenticate, requireRole('CUSTOMER'), customerPortalController.listPayments);
router.get('/payments/:id/receipt', authenticate, requireRole('CUSTOMER'), customerPortalController.getPaymentReceipt);

module.exports = router;