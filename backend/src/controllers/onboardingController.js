const onboardingService = require('../services/onboardingService');
const apiResponse = require('../utils/apiResponse');

class OnboardingController {
    async getStatus(req, res, next) {
        try {
            const state = await onboardingService.getOnboardingState(req.user.organizationId);
            return apiResponse.success(res, 'Onboarding status retrieved', state);
        } catch (error) {
            next(error);
        }
    }

    async updateBusiness(req, res, next) {
        try {
            const result = await onboardingService.updateBusiness(
                req.user.organizationId,
                req.user.id,
                req.body
            );
            return apiResponse.success(res, 'Business profile updated', result);
        } catch (error) {
            next(error);
        }
    }

    async updateBusinessType(req, res, next) {
        try {
            const result = await onboardingService.updateBusinessType(
                req.user.organizationId,
                req.body.businessType
            );
            return apiResponse.success(res, 'Business type updated and services initialized', result);
        } catch (error) {
            next(error);
        }
    }

    async getServices(req, res, next) {
        try {
            const services = await onboardingService.getOnboardingServices(req.user.organizationId);
            return apiResponse.success(res, 'Onboarding services retrieved', { services });
        } catch (error) {
            next(error);
        }
    }

    async updateServices(req, res, next) {
        try {
            const services = await onboardingService.updateServices(
                req.user.organizationId,
                req.body.services
            );
            return apiResponse.success(res, 'Services configured successfully', { services });
        } catch (error) {
            next(error);
        }
    }

    async updateSettings(req, res, next) {
        try {
            const state = await onboardingService.updateSettings(
                req.user.organizationId,
                req.body
            );
            return apiResponse.success(res, 'Business settings saved', state);
        } catch (error) {
            next(error);
        }
    }

    async complete(req, res, next) {
        try {
            const result = await onboardingService.completeOnboarding(req.user.organizationId);
            return apiResponse.success(res, 'Onboarding completed successfully', result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new OnboardingController();