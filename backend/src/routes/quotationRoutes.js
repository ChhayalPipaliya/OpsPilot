const express = require('express');
const router = express.Router();
const quotationController = require('../controllers/quotationController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { createQuotationValidator, updateQuotationValidator, acceptQuotationValidator, rejectQuotationValidator, convertToJobValidator } = require('../validators/quotationValidators');

router.use(authenticate);

router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), quotationController.list);
router.post('/calculate', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), quotationController.calculate);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), quotationController.getById);
router.post('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(createQuotationValidator), quotationController.create);
router.put('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(updateQuotationValidator), quotationController.update);
router.post('/:id/send', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), quotationController.send);
router.post('/:id/accept', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(acceptQuotationValidator), quotationController.accept);
router.post('/:id/reject', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(rejectQuotationValidator), quotationController.reject);
router.post('/:id/convert-to-job', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(convertToJobValidator), quotationController.convertToJob);
router.delete('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), quotationController.delete);

module.exports = router;