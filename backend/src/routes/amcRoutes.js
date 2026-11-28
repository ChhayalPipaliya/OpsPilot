const express = require('express');
const router = express.Router();
const amcController = require('../controllers/amcController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use('/amc-contracts', authenticate);

router.get('/amc-contracts', (req, res) => amcController.listAmcs(req, res));
router.post('/amc-contracts', requireRole(['OWNER', 'ADMIN', 'DISPATCHER']), (req, res) => amcController.createAmc(req, res));
router.get('/amc-contracts/:id', (req, res) => amcController.getAmcById(req, res));
router.put('/amc-contracts/:id', requireRole(['OWNER', 'ADMIN', 'DISPATCHER']), (req, res) => amcController.updateAmc(req, res));

module.exports = router;
