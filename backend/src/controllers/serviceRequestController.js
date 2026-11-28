const serviceRequestService = require('../services/serviceRequestService');
const serviceCoverageService = require('../services/serviceCoverageService');
const apiResponse = require('../utils/apiResponse');

class ServiceRequestController {
    async list(req, res, next) {
        try {
            const { search, status, priority, serviceId, customerId, page, limit } = req.query;
            const result = await serviceRequestService.listRequests({
                organizationId: req.user.organizationId,
                search,
                status,
                priority,
                serviceId,
                customerId,
                page,
                limit,
            });
            return apiResponse.success(res, 'Service requests retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const request = await serviceRequestService.getRequestById({
                organizationId: req.user.organizationId,
                requestId: req.params.id,
            });
            return apiResponse.success(res, 'Service request retrieved successfully', request);
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const request = await serviceRequestService.createRequest({
                organizationId: req.user.organizationId,
                userId: req.user.id,
                data: req.body,
            });
            return apiResponse.created(res, 'Service request created successfully', request);
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const request = await serviceRequestService.updateRequest({
                organizationId: req.user.organizationId,
                requestId: req.params.id,
                data: req.body,
            });
            return apiResponse.success(res, 'Service request updated successfully', request);
        } catch (error) {
            next(error);
        }
    }

    async convertToJob(req, res, next) {
        try {
            const { scheduledAt, technicianId, internalNotes } = req.body;
            const job = await serviceRequestService.convertToJob({
                organizationId: req.user.organizationId,
                requestId: req.params.id,
                userId: req.user.id,
                scheduledAt,
                technicianId,
                internalNotes,
            });
            return apiResponse.created(res, 'Service request successfully converted to job', job);
        } catch (error) {
            next(error);
        }
    }

    async decline(req, res, next) {
        try {
            const { reason } = req.body;
            const result = await serviceRequestService.declineRequest({
                organizationId: req.user.organizationId,
                requestId: req.params.id,
                userId: req.user.id,
                reason,
            });
            return apiResponse.success(res, 'Service request declined successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async checkArea(req, res, next) {
        try {
            const { lat, lng, latitude, longitude } = req.query;
            const targetLat = lat !== undefined ? lat : latitude;
            const targetLng = lng !== undefined ? lng : longitude;

            const organizationId = req.user.organizationId;
            const result = await serviceCoverageService.checkArea({
                organizationId,
                latitude: targetLat,
                longitude: targetLng,
            });

            return apiResponse.success(res, 'Coverage check evaluated', result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ServiceRequestController();