const express = require('express');
const router = express.Router();
const automationRuleController = require('../controllers/automationRuleController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use('/automation-rules', authenticate);

router.get('/automation-rules', (req, res) => automationRuleController.listRules(req, res));
router.post('/automation-rules', requireRole(['OWNER', 'ADMIN']), (req, res) => automationRuleController.createRule(req, res));
router.put('/automation-rules/:id', requireRole(['OWNER', 'ADMIN']), (req, res) => automationRuleController.updateRule(req, res));
router.delete('/automation-rules/:id', requireRole(['OWNER', 'ADMIN']), (req, res) => automationRuleController.deleteRule(req, res));

module.exports = router;
