const assetService = require('../services/assetService');
const apiResponse = require('../utils/apiResponse');

class AssetController {
    async listByCustomer(req, res, next) {
        try {
            const assets = await assetService.listCustomerAssets({
                organizationId: req.user.organizationId,
                customerId: req.params.customerId,
            });
            return apiResponse.success(res, 'Customer assets retrieved successfully', assets);
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const asset = await assetService.getAssetById({
                organizationId: req.user.organizationId,
                assetId: req.params.id,
            });
            return apiResponse.success(res, 'Asset retrieved successfully', asset);
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const asset = await assetService.createAsset({
                organizationId: req.user.organizationId,
                customerId: req.params.customerId,
                data: req.body,
            });
            return apiResponse.created(res, 'Asset created successfully', asset);
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const asset = await assetService.updateAsset({
                organizationId: req.user.organizationId,
                assetId: req.params.id,
                data: req.body,
            });
            return apiResponse.success(res, 'Asset updated successfully', asset);
        } catch (error) {
            next(error);
        }
    }

    async archive(req, res, next) {
        try {
            const result = await assetService.archiveAsset({
                organizationId: req.user.organizationId,
                assetId: req.params.id,
            });
            return apiResponse.success(res, 'Asset archived successfully', result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AssetController();