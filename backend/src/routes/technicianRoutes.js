const express = require('express');
const router = express.Router();
const technicianController = require('../controllers/technicianController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');

router.use(authenticate);

router.get('/jobs', requireRole('TECHNICIAN'), technicianController.getTechnicianJobs);
router.get('/jobs/:id', requireRole('TECHNICIAN'), technicianController.getTechnicianJobById);

module.exports = router;
