const globalCustomerAuthService = require('../services/globalCustomerAuthService');
const apiResponse = require('../utils/apiResponse');

class MarketplaceAuthController {
    async register(req, res, next) {
        try {
            const { fullName, email, password, phone } = req.body;
            const result = await globalCustomerAuthService.register({
                fullName,
                email,
                password,
                phone,
            });

            return apiResponse.created(res, 'Global customer registered successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async login(req, res, next) {
        try {
            const { email, password } = req.body;
            const result = await globalCustomerAuthService.login({
                email,
                password,
            });

            return apiResponse.success(res, 'Global customer login successful', result);
        } catch (error) {
            next(error);
        }
    }

    async me(req, res, next) {
        try {
            const profile = await globalCustomerAuthService.getProfile(req.user.id);
            return apiResponse.success(res, 'Global customer profile retrieved', profile);
        } catch (error) {
            next(error);
        }
    }

    async listMemberships(req, res, next) {
        try {
            const memberships = await globalCustomerAuthService.listMemberships(req.user.id);
            return apiResponse.success(res, 'Memberships retrieved successfully', memberships);
        } catch (error) {
            next(error);
        }
    }

    async linkAccount(req, res, next) {
        try {
            const { organizationId, email, password } = req.body;
            const result = await globalCustomerAuthService.linkLegacyAccount({
                globalCustomerId: req.user.id,
                organizationId,
                email,
                password,
            });

            return apiResponse.success(res, 'Account linked successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async switchTenant(req, res, next) {
        try {
            const { organizationId } = req.body;
            const result = await globalCustomerAuthService.switchTenant({
                globalCustomerId: req.user.id,
                organizationId,
            });

            return apiResponse.success(res, 'Switched to tenant session successfully', result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new MarketplaceAuthController();