const express = require('express');
const router = express.Router();
const templateController = require('../controllers/templateController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use('/notification-templates', authenticate);

router.get('/notification-templates', (req, res) => templateController.listTemplates(req, res));
router.get('/notification-templates/:id', (req, res) => templateController.getTemplateById(req, res));
router.post('/notification-templates', requireRole(['OWNER', 'ADMIN']), (req, res) => templateController.createTemplate(req, res));
router.put('/notification-templates/:id', requireRole(['OWNER', 'ADMIN']), (req, res) => templateController.updateTemplate(req, res));
router.delete('/notification-templates/:id', requireRole(['OWNER', 'ADMIN']), (req, res) => templateController.deleteTemplate(req, res));

module.exports = router;
