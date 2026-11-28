const organizationGatewayService = require('../services/organizationGatewayService');
const apiResponse = require('../utils/apiResponse');

class OrganizationGatewayController {
    async getGateway(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const config = await organizationGatewayService.getGatewayConfig(organizationId);
            return apiResponse.success(res, 'Payment gateway configuration retrieved', config);
        } catch (error) {
            next(error);
        }
    }

    async saveGateway(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const { keyId, keySecret, webhookSecret, provider } = req.body;

            const result = await organizationGatewayService.saveGatewayConfig({
                organizationId,
                provider: provider || 'RAZORPAY',
                keyId,
                keySecret,
                webhookSecret,
                userId,
            });

            return apiResponse.success(res, 'Payment gateway credentials saved successfully. Please verify them to activate.', result);
        } catch (error) {
            next(error);
        }
    }

    async verifyGateway(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;

            const result = await organizationGatewayService.verifyGatewayCredentials({
                organizationId,
                userId,
            });

            return apiResponse.success(res, 'Payment gateway credentials verified and activated successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async toggleStatus(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { isActive } = req.body;

            const result = await organizationGatewayService.toggleGatewayStatus({
                organizationId,
                isActive: !!isActive,
            });

            return apiResponse.success(res, `Payment gateway ${isActive ? 'activated' : 'deactivated'} successfully`, result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new OrganizationGatewayController();