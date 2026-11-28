const express = require('express');
const router = express.Router();
const ratingController = require('../controllers/ratingController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { requireActiveSubscription, requireFeature } = require('../middleware/subscriptionAccessMiddleware');
const validate = require('../middleware/validate');
const { createRatingValidator, replyRatingValidator } = require('../validators/ratingValidators');

router.use(authenticate);

const checkRatingsSubscription = [requireActiveSubscription, requireFeature('ratings_enabled')];

router.post('/', requireRole('CUSTOMER', 'OWNER', 'ADMIN'), ...checkRatingsSubscription, validate(createRatingValidator), ratingController.create);

router.get('/me', requireRole('CUSTOMER'), ...checkRatingsSubscription, ratingController.getMyRatings);
router.get('/job/:jobId', requireRole('CUSTOMER', 'OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN'), ...checkRatingsSubscription, ratingController.getJobRating);

router.get('/technician-snippet', requireRole('TECHNICIAN'), ...checkRatingsSubscription, ratingController.getTechnicianSnippet);

router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), ...checkRatingsSubscription, ratingController.list);
router.post('/:id/reply', requireRole('OWNER', 'ADMIN'), ...checkRatingsSubscription, validate(replyRatingValidator), ratingController.reply);
router.post('/:id/unpublish', requireRole('OWNER', 'ADMIN'), ...checkRatingsSubscription, ratingController.unpublish);
router.post('/:id/publish', requireRole('OWNER', 'ADMIN'), ...checkRatingsSubscription, ratingController.publish);

module.exports = router;