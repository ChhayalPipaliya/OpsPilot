const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use(authenticate);

router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), invoiceController.listInvoices);
router.post('/from-job/:jobId', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), invoiceController.generateFromJob);
router.post('/from-quotation/:quotationId', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), invoiceController.generateFromQuotation);
router.post('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), invoiceController.createInvoice);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), invoiceController.getInvoiceById);
router.put('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), invoiceController.updateDraft);
router.post('/:id/finalize', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), invoiceController.finalizeInvoice);
router.post('/:id/void', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), invoiceController.voidInvoice);

module.exports = router;