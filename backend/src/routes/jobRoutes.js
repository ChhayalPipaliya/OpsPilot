const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const technicianController = require('../controllers/technicianController');
const { createJobValidator, assignTechnicianValidator, scheduleJobValidator, updateJobStatusValidator, updateCustomFieldsValidator } = require('../validators/jobValidators');
const { locationEventValidator, executionValidator, partsUsedValidator, otpVerificationValidator } = require('../validators/technicianValidators');

router.use(authenticate);

router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), jobController.list);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), jobController.getById);

router.post('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(createJobValidator), jobController.create );
router.put('/:id/technician', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(assignTechnicianValidator), jobController.assignTechnician);
router.put('/:id/schedule', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(scheduleJobValidator), jobController.schedule );

router.put('/:id/status', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(updateJobStatusValidator), jobController.updateStatus);
router.post('/:id/cancel', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), jobController.cancelJob);
router.put('/:id/custom-fields', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(updateCustomFieldsValidator), jobController.updateCustomFields);

router.post('/:id/location-events', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(locationEventValidator), technicianController.recordLocationEvent);
router.get('/:id/location-events', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.getLocationEvents);

router.put('/:id/execution', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(executionValidator), technicianController.saveExecution);

router.post('/:id/parts', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(partsUsedValidator), technicianController.addPart);

router.post( '/:id/media', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.uploadMedia);
router.get('/:id/media', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.getMedia);
router.delete('/:id/media/:mediaId', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.deleteMedia);

router.post('/:id/customer-approval/request', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.requestCustomerApproval);
router.post('/:id/customer-approval/verify', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), validate(otpVerificationValidator), technicianController.verifyCustomerApproval);
router.post('/:id/customer-approval/signature', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.saveSignatureApproval);

router.get('/:id/service-report', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN', 'CUSTOMER'), technicianController.getServiceReport);
router.get('/:id/activity', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), technicianController.getActivityTimeline);

module.exports = router;