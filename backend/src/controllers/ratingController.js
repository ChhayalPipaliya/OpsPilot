const ratingService = require('../services/ratingService');
const apiResponse = require('../utils/apiResponse');
const { ValidationError, ForbiddenError } = require('../utils/errors');

class RatingController {
    async create(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            let customerId = req.user.customerId;

            if (!customerId && req.user.role === 'CUSTOMER') {
                customerId = req.user.customerId || req.user.id;
            }

            const rating = await ratingService.createRating({
                organizationId,
                customerId,
                jobId: req.body.jobId,
                rating: req.body.rating,
                reviewText: req.body.reviewText,
                tags: req.body.tags,
            });

            return apiResponse.created(res, 'Thank you! Your rating and review have been recorded.', rating);
        } catch (err) {
            next(err);
        }
    }

    async getMyRatings(req, res, next) {
        try {
            const customerId = req.user.customerId || req.user.id;
            const organizationId = req.user.organizationId;
            const { page, limit } = req.query;

            const result = await ratingService.getCustomerRatings({
                customerId,
                organizationId,
                page,
                limit,
            });

            return apiResponse.success(res, 'Ratings retrieved successfully', result.items, 200, result.pagination);
        } catch (err) {
            next(err);
        }
    }

    async getJobRating(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const customerId = req.user.role === 'CUSTOMER' ? (req.user.customerId || req.user.id) : null;
            const rating = await ratingService.getRatingForJob({
                organizationId,
                jobId: req.params.jobId,
                customerId,
            });

            return apiResponse.success(res, 'Job rating retrieved', rating);
        } catch (err) {
            next(err);
        }
    }

    async list(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { technicianId, rating, hasReply, from, to, page, limit } = req.query;

            const result = await ratingService.listRatings({
                organizationId,
                technicianId,
                rating,
                hasReply,
                from,
                to,
                page,
                limit,
            });

            return apiResponse.success(res, 'Reviews retrieved successfully', {
                items: result.items,
                stats: result.stats,
                pagination: result.pagination,
            }, 200, {
                stats: result.stats,
                ...result.pagination,
            });

        } catch (err) {
            next(err);
        }
    }

    async reply(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const rating = await ratingService.replyToRating({
                organizationId,
                ratingId: req.params.id,
                replyText: req.body.replyText,
                userId: req.user.id,
            });

            return apiResponse.success(res, 'Reply added to review', rating);
        } catch (err) {
            next(err);
        }
    }

    async unpublish(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const rating = await ratingService.setPublishedStatus({
                organizationId,
                ratingId: req.params.id,
                isPublished: false,
            });

            return apiResponse.success(res, 'Review has been unpublished', rating);
        } catch (err) {
            next(err);
        }
    }

    async publish(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const rating = await ratingService.setPublishedStatus({
                organizationId,
                ratingId: req.params.id,
                isPublished: true,
            });

            return apiResponse.success(res, 'Review has been published', rating);
        } catch (err) {
            next(err);
        }
    }

    async getPublicRatings(req, res, next) {
        try {
            const { id } = req.params;
            const { page, limit } = req.query;

            const result = await ratingService.getProviderPublicRatings({
                providerIdOrSlug: id,
                page,
                limit,
            });

            return apiResponse.success(res, 'Provider reviews retrieved successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async getTechnicianSnippet(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            let technicianId = req.user.technicianId;

            if (!technicianId) {
                const { query } = require('../config/db');
                const techRes = await query(
                    `SELECT id FROM technicians WHERE user_id = $1 AND organization_id = $2 LIMIT 1`,
                    [req.user.id, organizationId]
                );
                technicianId = techRes.rows[0]?.id || null;
            }

            if (!technicianId) {
                return apiResponse.success(res, 'No technician profile found', { averageRating: 0, totalRatings: 0, latestReview: null });
            }

            const result = await ratingService.getTechnicianRatingSnippet({
                organizationId,
                technicianId,
            });

            return apiResponse.success(res, 'Technician rating summary', result);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new RatingController();