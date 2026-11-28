const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use(['/notifications', '/notification-preferences', '/notification-deliveries'], authenticate);

router.get('/notifications', (req, res) => notificationController.getInAppNotifications(req, res));
router.put('/notifications/read-all', (req, res) => notificationController.markAllAsRead(req, res));
router.put('/notifications/:id/read', (req, res) => notificationController.markAsRead(req, res));

router.get('/notification-preferences', (req, res) => notificationController.getPreferences(req, res));
router.put('/notification-preferences', requireRole(['OWNER', 'ADMIN']), (req, res) => notificationController.updatePreferences(req, res));

router.get('/notification-deliveries', requireRole(['OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT']), (req, res) => notificationController.getDeliveries(req, res));

module.exports = router;
