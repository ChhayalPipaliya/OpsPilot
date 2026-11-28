const platformAdminService = require('../services/platformAdminService');
const platformAuditService = require('../services/platformAuditService');
const apiResponse = require('../utils/apiResponse');

const adminFrom = (req) => ({ id: req.user.id, email: req.user.email });

class PlatformController {
    async getSummary(req, res, next) {
        try {
            const data = await platformAdminService.getPlatformSummary();
            return apiResponse.success(res, 'Platform summary retrieved', data);
        } catch (err) { next(err); }
    }

    async listOrganizations(req, res, next) {
        try {
            const { search = '', status = '', page, limit } = req.query;
            const isExplicitlyPaginated = page !== undefined || limit !== undefined;
            const data = await platformAdminService.listOrganizations({
                search,
                status,
                page: page ? parseInt(page, 10) : 1,
                limit: limit ? Math.min(parseInt(limit, 10), 100) : 100,
            });

            if (!isExplicitlyPaginated && !search && !status) {
                return apiResponse.success(res, 'Organizations retrieved successfully', data.organizations);
            }

            return apiResponse.success(res, 'Organizations retrieved successfully', {
                organizations: data.organizations,
                total: data.total,
                page: data.page,
                limit: data.limit,
                totalPages: data.totalPages,
                pagination: {
                    total: data.total,
                    page: data.page,
                    limit: data.limit,
                    totalPages: data.totalPages,
                },
            });
        } catch (err) { next(err); }
    }

    async createOrganization(req, res, next) {
        try {
            const result = await platformAdminService.createOrganization(req.body, adminFrom(req));
            return apiResponse.created(res, 'Organization created successfully', result);
        } catch (err) { next(err); }
    }

    async getOrganization(req, res, next) {
        try {
            const data = await platformAdminService.getOrganization(req.params.id);
            return apiResponse.success(res, 'Organization retrieved', data);
        } catch (err) { next(err); }
    }

    async suspendOrganization(req, res, next) {
        try {
            const { reason } = req.body;
            const result = await platformAdminService.suspendOrganization(req.params.id, reason, adminFrom(req));
            return apiResponse.success(res, 'Organization suspended successfully', result);
        } catch (err) { next(err); }
    }

    async reactivateOrganization(req, res, next) {
        try {
            const { reason } = req.body;
            const result = await platformAdminService.reactivateOrganization(req.params.id, reason, adminFrom(req));
            return apiResponse.success(res, 'Organization reactivated successfully', result);
        } catch (err) { next(err); }
    }

    async extendTrial(req, res, next) {
        try {
            const { additionalDays, reason } = req.body;
            const result = await platformAdminService.extendTrial(req.params.id, additionalDays, reason, adminFrom(req));
            return apiResponse.success(res, 'Trial extended successfully', result);
        } catch (err) { next(err); }
    }

    async getOrganizationUsage(req, res, next) {
        try {
            const usage = await platformAdminService.getOrganizationUsage(req.params.id);
            return apiResponse.success(res, 'Organization usage retrieved', usage);
        } catch (err) { next(err); }
    }

    async listPlans(req, res, next) {
        try {
            const plans = await platformAdminService.listPlans();
            return apiResponse.success(res, 'Plans retrieved successfully', plans);
        } catch (err) { next(err); }
    }

    async createPlan(req, res, next) {
        try {
            const plan = await platformAdminService.createPlan(req.body, adminFrom(req));
            return apiResponse.created(res, 'Plan created successfully', plan);
        } catch (err) { next(err); }
    }

    async updatePlan(req, res, next) {
        try {
            const result = await platformAdminService.updatePlan(req.params.id, req.body, adminFrom(req));
            return apiResponse.success(res, 'Plan updated successfully', result);
        } catch (err) { next(err); }
    }

    async deactivatePlan(req, res, next) {
        try {
            const result = await platformAdminService.deactivatePlan(req.params.id, adminFrom(req));
            return apiResponse.success(res, 'Plan deactivated successfully', result);
        } catch (err) { next(err); }
    }

    async listSubscriptions(req, res, next) {
        try {
            const { status = '', planId = '', page = 1, limit = 20 } = req.query;
            const data = await platformAdminService.listSubscriptions({
                status,
                planId,
                page: parseInt(page, 10),
                limit: Math.min(parseInt(limit, 10), 100),
            });
            return apiResponse.success(res, 'Subscriptions retrieved successfully', data);
        } catch (err) { next(err); }
    }

    async getSubscription(req, res, next) {
        try {
            const data = await platformAdminService.getSubscription(req.params.id);
            return apiResponse.success(res, 'Subscription retrieved', data);
        } catch (err) { next(err); }
    }

    async getPlatformUsage(req, res, next) {
        try {
            const { page = 1, limit = 20, planKey = '' } = req.query;
            const data = await platformAdminService.getPlatformUsage({
                page: parseInt(page, 10),
                limit: Math.min(parseInt(limit, 10), 100),
                planKey,
            });
            return apiResponse.success(res, 'Platform usage retrieved', data);
        } catch (err) { next(err); }
    }

    async listEntitlements(req, res, next) {
        try {
            const { page = 1, limit = 50 } = req.query;
            const data = await platformAdminService.listAllEntitlements({
                page: parseInt(page, 10),
                limit: Math.min(parseInt(limit, 10), 100),
            });
            return apiResponse.success(res, 'Entitlements retrieved', data);
        } catch (err) { next(err); }
    }

    async createEntitlement(req, res, next) {
        try {
            const { organizationId, featureKey, overrideLimit, isEnabled, expiresAt, reason } = req.body;
            const result = await platformAdminService.createEntitlement(
                organizationId, { featureKey, overrideLimit, isEnabled, expiresAt, reason }, adminFrom(req)
            );
            return apiResponse.created(res, 'Entitlement override created', result);
        } catch (err) { next(err); }
    }

    async updateEntitlement(req, res, next) {
        try {
            const result = await platformAdminService.updateEntitlement(req.params.id, req.body, adminFrom(req));
            return apiResponse.success(res, 'Entitlement updated', result);
        } catch (err) { next(err); }
    }

    async deleteEntitlement(req, res, next) {
        try {
            const result = await platformAdminService.deleteEntitlement(req.params.id, adminFrom(req));
            return apiResponse.success(res, 'Entitlement removed', result);
        } catch (err) { next(err); }
    }

    async listBusinessTypes(req, res, next) {
        try {
            const data = await platformAdminService.listBusinessTypes();
            return apiResponse.success(res, 'Business types retrieved', data);
        } catch (err) { next(err); }
    }

    async updateBusinessType(req, res, next) {
        try {
            const result = await platformAdminService.updateBusinessType(req.params.id, req.body, adminFrom(req));
            return apiResponse.success(res, 'Business type updated', result);
        } catch (err) { next(err); }
    }

    async createBusinessType(req, res, next) {
        try {
            const result = await platformAdminService.createBusinessType(req.body, adminFrom(req));
            return apiResponse.created(res, 'Business type created successfully', result);
        } catch (err) { next(err); }
    }

    async getAuditLogs(req, res, next) {
        try {
            const { page = 1, limit = 50, action, organizationId, adminId, fromDate, toDate } = req.query;
            const data = await platformAdminService.getPlatformAuditLogs({
                page: parseInt(page, 10),
                limit: Math.min(parseInt(limit, 10), 200),
                action,
                organizationId,
                adminId,
                fromDate,
                toDate,
            });
            return apiResponse.success(res, 'Audit logs retrieved', data);
        } catch (err) { next(err); }
    }

    async getPlatformHealth(req, res, next) {
        try {
            const data = await platformAdminService.getPlatformHealth();
            return apiResponse.success(res, 'Platform health retrieved', data);
        } catch (err) { next(err); }
    }

    async getDemoOrganizations(req, res, next) {
        try {
            const data = await platformAdminService.getDemoOrganizations();
            return apiResponse.success(res, 'Demo organizations retrieved', data);
        } catch (err) { next(err); }
    }

    async getPlatformSettings(req, res, next) {
        try {
            const data = await platformAdminService.getPlatformSettings();
            return apiResponse.success(res, 'Platform settings retrieved', data);
        } catch (err) { next(err); }
    }

    async updatePlatformSetting(req, res, next) {
        try {
            const { key, value } = req.body;
            const result = await platformAdminService.updatePlatformSetting(key, value, adminFrom(req));
            return apiResponse.success(res, 'Platform setting updated', result);
        } catch (err) { next(err); }
    }

    async setEntitlements(req, res, next) {
        try {
            const result = await platformAdminService.createEntitlement(req.params.id, req.body, adminFrom(req));
            return apiResponse.success(res, 'Entitlement override saved successfully', result);
        } catch (err) { next(err); }
    }
}

module.exports = new PlatformController();