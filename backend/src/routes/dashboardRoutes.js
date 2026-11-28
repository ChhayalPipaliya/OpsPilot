const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use(authenticate);
router.use(requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'));

router.get('/summary', dashboardController.getSummary);
router.get('/summary-metrics', dashboardController.getSummary);
router.get('/upcoming-jobs', dashboardController.getUpcomingJobs);
router.get('/recent-requests', dashboardController.getRecentRequests);
router.get('/recent-customers', dashboardController.getRecentCustomers);

module.exports = router;
