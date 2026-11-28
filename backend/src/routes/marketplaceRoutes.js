const express = require('express');
const router = express.Router();
const marketplaceController = require('../controllers/marketplaceController');
const marketplaceBookingController = require('../controllers/marketplaceBookingController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { listProvidersValidator, saveProfileValidator, checkAreaValidator, createMarketplaceBookingValidator} = require('../validators/marketplaceValidators');

const ratingController = require('../controllers/ratingController');
const { publicApiLimiter } = require('../middleware/rateLimiter');

router.get('/categories', marketplaceController.listCategories);
router.get('/providers', validate(listProvidersValidator), marketplaceController.listProviders);
router.get('/providers/:slug', marketplaceController.getProvider);
router.get('/providers/:id/ratings', publicApiLimiter, ratingController.getPublicRatings);

router.post('/providers/:slug/check-area', publicApiLimiter, validate(checkAreaValidator), marketplaceBookingController.checkArea);
router.post('/bookings', authenticate, requireRole('CUSTOMER'), validate(createMarketplaceBookingValidator), marketplaceBookingController.createBooking);
router.get('/bookings', authenticate, requireRole('CUSTOMER'), marketplaceBookingController.listBookings);
router.get('/bookings/:id', authenticate, requireRole('CUSTOMER'), marketplaceBookingController.getBooking);
router.post('/bookings/:id/cancel', authenticate, requireRole('CUSTOMER'), marketplaceBookingController.cancelBooking);

router.get('/profile', authenticate, requireRole('OWNER', 'ADMIN'), marketplaceController.getMyProfile);
router.put('/profile', authenticate, requireRole('OWNER', 'ADMIN'), validate(saveProfileValidator), marketplaceController.updateMyProfile);

module.exports = router;