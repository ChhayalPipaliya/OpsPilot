const jobService = require('../services/jobService');
const apiResponse = require('../utils/apiResponse');

class JobController {
    async list(req, res, next) {
        try {
            const { search, status, priority, technicianId, serviceId, customerId, page, limit } = req.query;
      
            let scopedTechId = technicianId;
            if (req.user.role === 'TECHNICIAN') {
                if (!req.user.technicianId) {
                    return apiResponse.success(res, 'Jobs retrieved successfully', {
                        jobs: [],
                        pagination: {
                            total: 0,
                            page: Math.max(1, parseInt(page, 10) || 1),
                            limit: Math.min(100, Math.max(1, parseInt(limit, 10) || 20)),
                            totalPages: 0,
                        },
                    });
                }
                scopedTechId = req.user.technicianId;
            }

            const result = await jobService.listJobs({
                organizationId: req.user.organizationId,
                search,
                status,
                priority,
                technicianId: scopedTechId,
                serviceId,
                customerId,
                page,
                limit,
            });
            return apiResponse.success(res, 'Jobs retrieved successfully', {
                ...result,
                jobs: result.data || result.items || [],
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const job = await jobService.getJobById({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
            });

            if (req.user.role === 'TECHNICIAN' && (!req.user.technicianId || job.technician_id !== req.user.technicianId)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only view jobs assigned to you.',
                });
            }

            return apiResponse.success(res, 'Job retrieved successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const job = await jobService.createJob({
                organizationId: req.user.organizationId,
                userId: req.user.id,
                data: req.body,
            });
            return apiResponse.created(res, 'Job created successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async assignTechnician(req, res, next) {
        try {
            const { technicianId } = req.body;
            const job = await jobService.assignTechnician({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                technicianId,
            });
            return apiResponse.success(res, 'Technician assigned successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async schedule(req, res, next) {
        try {
            const { scheduledAt, technicianId } = req.body;
            const job = await jobService.scheduleJob({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                scheduledAt,
                technicianId,
            });
            return apiResponse.success(res, 'Job scheduled successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async updateStatus(req, res, next) {
        try {
            const { status, internalNotes } = req.body;
            const job = await jobService.updateJobStatus({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                status,
                internalNotes,
                userRole: req.user?.role,
                technicianId: req.user?.technicianId,
            });
            return apiResponse.success(res, 'Job status updated successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async updateCustomFields(req, res, next) {
        try {
            const { customFieldsData } = req.body;
            const job = await jobService.updateJobCustomFields({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                customFieldsData,
                userRole: req.user?.role,
                technicianId: req.user?.technicianId,
                userId: req.user?.id,
            });
            return apiResponse.success(res, 'Custom fields updated successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async cancelJob(req, res, next) {
        try {
            const { reason } = req.body;
            const job = await jobService.cancelJob({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                userId: req.user.id,
                reason,
            });
            return apiResponse.success(res, 'Job cancelled successfully', job);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new JobController();