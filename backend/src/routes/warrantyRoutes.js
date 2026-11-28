const express = require('express');
const router = express.Router();
const warrantyController = require('../controllers/warrantyController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use('/warranties', authenticate);

router.get('/warranties', (req, res) => warrantyController.listWarranties(req, res));
router.post('/warranties', requireRole(['OWNER', 'ADMIN', 'DISPATCHER']), (req, res) => warrantyController.createWarranty(req, res));
router.get('/warranties/:id', (req, res) => warrantyController.getWarrantyById(req, res));
router.put('/warranties/:id', requireRole(['OWNER', 'ADMIN', 'DISPATCHER']), (req, res) => warrantyController.updateWarranty(req, res));

module.exports = router;
