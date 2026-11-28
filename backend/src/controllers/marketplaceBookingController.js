const marketplaceBookingService = require('../services/marketplaceBookingService');
const apiResponse = require('../utils/apiResponse');
const { ValidationError } = require('../utils/errors');

class MarketplaceBookingController {
    async checkArea(req, res, next) {
        try {
            const { slug } = req.params;
            const { latitude, longitude } = req.body;

            const result = await marketplaceBookingService.checkProviderArea({
                slug,
                latitude,
                longitude,
            });

            return apiResponse.success(res, 'Coverage check completed', result);
        } catch (err) {
            next(err);
        }
    }

    async createBooking(req, res, next) {
        try {
            const globalCustomerId = req.user.customerId || req.user.globalCustomerId || req.user.id;
            const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];

            if (!idempotencyKey || !String(idempotencyKey).trim()) {
                throw new ValidationError('Idempotency-Key header is required for marketplace bookings.');
            }

            const {
                providerSlug,
                serviceId,
                address,
                latitude,
                longitude,
                preferredDate,
                preferredTimeStart,
                preferredTimeEnd,
                description,
                contactPhone,
                customerNotes,
                priority,
            } = req.body;

            const result = await marketplaceBookingService.createBooking({
                globalCustomerId,
                idempotencyKey: String(idempotencyKey).trim(),
                providerSlug,
                serviceId,
                address,
                latitude,
                longitude,
                preferredDate,
                preferredTimeStart,
                preferredTimeEnd,
                description,
                contactPhone,
                customerNotes,
                priority,
            });

            return apiResponse.created(res, 'Marketplace booking created successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async listBookings(req, res, next) {
        try {
            const globalCustomerId = req.user.customerId || req.user.globalCustomerId || req.user.id;
            const { page, limit } = req.query;

            const result = await marketplaceBookingService.listBookings({
                globalCustomerId,
                page,
                limit,
            });

            return apiResponse.success(
                res,
                'Marketplace bookings retrieved successfully',
                result.items,
                200,
                result.pagination
            );
        } catch (err) {
            next(err);
        }
    }

    async getBooking(req, res, next) {
        try {
            const globalCustomerId = req.user.customerId || req.user.globalCustomerId || req.user.id;
            const { id } = req.params;

            const result = await marketplaceBookingService.getBookingById({
                globalCustomerId,
                bookingId: id,
            });

            return apiResponse.success(res, 'Booking retrieved successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async cancelBooking(req, res, next) {
        try {
            const globalCustomerId = req.user.customerId || req.user.globalCustomerId || req.user.id;
            const { id } = req.params;
            const { reason } = req.body;

            const result = await marketplaceBookingService.cancelBooking({
                globalCustomerId,
                bookingId: id,
                reason,
            });

            return apiResponse.success(res, 'Booking cancelled successfully', result);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new MarketplaceBookingController();