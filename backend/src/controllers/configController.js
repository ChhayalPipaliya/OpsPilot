const configService = require('../services/configService');
const apiResponse = require('../utils/apiResponse');

class ConfigController {
    async getBusinessConfig(req, res, next) {
        try {
            const config = await configService.getOrganizationBusinessConfig(req.user.organizationId);
            return apiResponse.success(res, 'Business configuration retrieved', config);
        } catch (error) {
            next(error);
        }
    }

    async getServices(req, res, next) {
        try {
            const services = await configService.getServices(req.user.organizationId);
            return apiResponse.success(res, 'Services retrieved', { services });
        } catch (error) {
            next(error);
        }
    }

    async getServiceByKey(req, res, next) {
        try {
            const service = await configService.getServiceByKey(
                req.user.organizationId,
                req.params.serviceKey
            );
            return apiResponse.success(res, 'Service detail retrieved', service);
        } catch (error) {
            next(error);
        }
    }

    async getWorkflows(req, res, next) {
        try {
            const workflows = await configService.getWorkflows(req.user.organizationId);
            return apiResponse.success(res, 'Workflows retrieved', { workflows });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ConfigController();