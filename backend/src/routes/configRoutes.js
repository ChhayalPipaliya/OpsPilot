const express = require('express');
const router = express.Router();
const configController = require('../controllers/configController');
const authenticate = require('../middleware/authenticate');

router.use(authenticate);

router.get('/business', configController.getBusinessConfig);
router.get('/services', configController.getServices);
router.get('/services/:serviceKey', configController.getServiceByKey);
router.get('/workflows', configController.getWorkflows);

module.exports = router;
