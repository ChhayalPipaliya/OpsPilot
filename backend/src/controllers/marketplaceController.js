const marketplaceService = require('../services/marketplaceService');
const apiResponse = require('../utils/apiResponse');

class MarketplaceController {
    async listProviders(req, res, next) {
        try {
            const { page, limit, category, city, search, sortBy, sortOrder } = req.query;
            const result = await marketplaceService.listProviders({
                page,
                limit,
                category,
                city,
                search,
                sortBy,
                sortOrder,
            });

            return apiResponse.success(
                res,
                'Providers retrieved successfully',
                result.items,
                200,
                result.pagination
            );
        } catch (err) {
            next(err);
        }
    }

    async getProvider(req, res, next) {
        try {
            const { slug } = req.params;
            const result = await marketplaceService.getProviderBySlug(slug);
            return apiResponse.success(res, 'Provider details retrieved successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async listCategories(req, res, next) {
        try {
            const categories = await marketplaceService.listCategories();
            return apiResponse.success(res, 'Categories retrieved successfully', categories);
        } catch (err) {
            next(err);
        }
    }

    async getMyProfile(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const result = await marketplaceService.getOrganizationProfile(organizationId);
            return apiResponse.success(res, 'Marketplace profile retrieved successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async updateMyProfile(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const result = await marketplaceService.saveOrganizationProfile({
                organizationId,
                userId,
                data: req.body,
            });
            return apiResponse.success(res, 'Marketplace profile updated successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async adminListProfiles(req, res, next) {
        try {
            const { page, limit, approvalStatus, search } = req.query;
            const result = await marketplaceService.listProfilesForAdmin({
                page,
                limit,
                approvalStatus,
                search,
            });
            return apiResponse.success(
                res,
                'Marketplace profiles retrieved successfully',
                result.items,
                200,
                result.pagination
            );
        } catch (err) {
            next(err);
        }
    }

    async adminSetApproval(req, res, next) {
        try {
            const { id } = req.params;
            const { approvalStatus } = req.body;
            const adminUserId = req.user.id;
            const result = await marketplaceService.setProfileApproval({
                profileId: id,
                approvalStatus,
                adminUserId,
            });
            return apiResponse.success(res, 'Profile approval updated successfully', result);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new MarketplaceController();