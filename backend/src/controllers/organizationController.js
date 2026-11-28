const serviceCoverageService = require('../services/serviceCoverageService');
const apiResponse = require('../utils/apiResponse');

class OrganizationController {
    async getServiceArea(req, res, next) {
        try {
            const data = await serviceCoverageService.getServiceAreaSettings(req.user.organizationId);
            return apiResponse.success(res, 'Service coverage settings retrieved successfully', data);
        } catch (error) {
            next(error);
        }
    }

    async updateServiceArea(req, res, next) {
        try {
            const data = await serviceCoverageService.updateServiceAreaSettings(
                req.user.organizationId,
                req.body,
                req.user.id
            );
            return apiResponse.success(res, 'Service coverage settings updated successfully', data);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new OrganizationController();