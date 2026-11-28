const technicianJobService = require('../services/technicianJobService');
const customerApprovalService = require('../services/customerApprovalService');
const serviceReportService = require('../services/serviceReportService');
const jobActivityService = require('../services/jobActivityService');
const assetService = require('../services/assetService');
const apiResponse = require('../utils/apiResponse');
const { query } = require('../config/db');

class TechnicianController {
    async getTechnicianJobs(req, res, next) {
        try {
            const { tab = 'today', search = '' } = req.query;
            const result = await technicianJobService.listAssignedJobs({
                organizationId: req.user.organizationId,
                technicianId: req.user.technicianId,
                tab, search,
            });

            return apiResponse.success(res, 'Assigned jobs retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getTechnicianJobById(req, res, next) {
        try {
            const job = await technicianJobService.getAssignedJobById({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
            });

            return apiResponse.success(res, 'Job details retrieved successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async recordLocationEvent(req, res, next) {
        try {
            const { latitude, longitude, accuracyMeters, eventType } = req.body;
            const location = await technicianJobService.recordLocationEvent({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
                eventType,
                latitude,
                longitude,
                accuracyMeters,
                userId: req.user.id,
            });

            return apiResponse.created(res, 'Location event recorded successfully', location);
        } catch (error) {
            next(error);
        }
    }

    async getLocationEvents(req, res, next) {
        try {
            if (req.user.role === 'TECHNICIAN') {
                const jobRes = await query(
                    `SELECT technician_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                    [req.params.id, req.user.organizationId]
                );
                if (jobRes.rows.length === 0 || jobRes.rows[0].technician_id !== req.user.technicianId) {
                    return res.status(403).json({
                        success: false,
                        message: 'Access denied. You can only view events for jobs assigned to you.',
                    });
                }
            }

            const resData = await query(
                `SELECT * FROM job_location_events 
                WHERE job_id = $1 AND organization_id = $2 
                ORDER BY captured_at DESC`,
                [req.params.id, req.user.organizationId]
            );
            return apiResponse.success(res, 'Location events retrieved successfully', resData.rows);
        } catch (error) {
            next(error);
        }
    }

    async saveExecution(req, res, next) {
        try {
            const { diagnosis, workPerformed, recommendedAction, customerNotes, internalNotes } = req.body;
            const execution = await technicianJobService.saveExecutionRecord({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
                diagnosis,
                workPerformed,
                recommendedAction,
                customerNotes,
                internalNotes,
                userId: req.user.id,
            });

            return apiResponse.success(res, 'Execution details saved successfully', execution);
        } catch (error) {
            next(error);
        }
    }

    async addPart(req, res, next) {
        try {
            const { partId, part_id, partName, partCode, quantity, unitCost, notes } = req.body;
            const part = await technicianJobService.addPartUsed({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
                partId: partId || part_id || null,
                partName,
                partCode,
                quantity,
                unitCost,
                notes,
                userId: req.user.id,
            });

            return apiResponse.created(res, 'Part recorded successfully', part);
        } catch (error) {
            next(error);
        }
    }

    async uploadMedia(req, res, next) {
        try {
            const { stage = 'BEFORE', base64Data, originalFilename, mimeType } = req.body;
            let fileData = { base64Data, originalFilename, mimeType };

            if (req.file) {
                fileData = {
                    buffer: req.file.buffer,
                    originalFilename: req.file.originalname,
                    mimeType: req.file.mimetype,
                };
            }

            const media = await technicianJobService.uploadMediaEvidence({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
                stage: stage || req.body.stage,
                fileData,
                userId: req.user.id,
            });

            return apiResponse.created(res, 'Evidence photo uploaded successfully', media);
        } catch (error) {
            next(error);
        }
    }

    async getMedia(req, res, next) {
        try {
            if (req.user.role === 'TECHNICIAN') {
                const jobRes = await query(
                    `SELECT technician_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                    [req.params.id, req.user.organizationId]
                );
                if (jobRes.rows.length === 0 || jobRes.rows[0].technician_id !== req.user.technicianId) {
                    return res.status(403).json({
                        success: false,
                        message: 'Access denied. You can only view media for jobs assigned to you.',
                    });
                }
            }

            const resData = await query(
                `SELECT * FROM job_media WHERE job_id = $1 AND organization_id = $2 ORDER BY created_at ASC`,
                [req.params.id, req.user.organizationId]
            );
            return apiResponse.success(res, 'Media retrieved successfully', resData.rows);
        } catch (error) {
            next(error);
        }
    }

    async deleteMedia(req, res, next) {
        try {
            const result = await technicianJobService.deleteMediaEvidence({
                organizationId: req.user.organizationId,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
                jobId: req.params.id,
                mediaId: req.params.mediaId,
                userId: req.user.id,
            });

            return apiResponse.success(res, 'Media deleted successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async requestCustomerApproval(req, res, next) {
        try {
            const isDevOrDemo = !!req.user.isDemo || process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
            const result = await customerApprovalService.requestCustomerApproval({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                userId: req.user.id,
                isDevOrDemo,
            });

            return apiResponse.success(res, 'Customer verification OTP requested successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async verifyCustomerApproval(req, res, next) {
        try {
            const { otp, notes } = req.body;
            const result = await customerApprovalService.verifyCustomerApproval({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                otp,
                notes,
                userId: req.user.id,
            });

            return apiResponse.success(res, 'Customer approval verified successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async saveSignatureApproval(req, res, next) {
        try {
            const { signerName, signatureData, notes } = req.body;
            const result = await customerApprovalService.saveSignatureApproval({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                signerName,
                signatureData,
                notes,
                userId: req.user.id,
            });

            return apiResponse.success(res, 'Customer digital signature saved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getServiceReport(req, res, next) {
        try {
            if (req.user.role === 'CUSTOMER') {
                const jobRes = await query(
                    `SELECT customer_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                    [req.params.id, req.user.organizationId]
                );
                if (jobRes.rows.length === 0 || jobRes.rows[0].customer_id !== req.user.customerId) {
                    return res.status(403).json({
                        success: false,
                        message: 'Access denied. You can only view service reports for your own jobs.',
                    });
                }
            }

            const report = await serviceReportService.generateReport({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
                technicianId: req.user.role === 'TECHNICIAN' ? req.user.technicianId : null,
            });

            if (req.query.format === 'html') {
                const html = serviceReportService.generateReportHtml(report);
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                return res.send(html);
            }

            if (req.query.format === 'pdf' || req.query.download === 'pdf') {
                const pdfBuffer = await serviceReportService.generateReportPdf(report);
                const rawFilename = `Service-Report-${report.reportNumber || report.reportId || report.job?.jobNumber || req.params.id}.pdf`;
                const filename = rawFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
                res.setHeader('Content-Type', 'application/pdf');
                res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                res.setHeader('Content-Length', pdfBuffer.length);
                return res.send(pdfBuffer);
            }

            return apiResponse.success(res, 'Digital Service Report retrieved successfully', report);
        } catch (error) {
            next(error);
        }
    }

    async getActivityTimeline(req, res, next) {
        try {
            if (req.user.role === 'TECHNICIAN') {
                const jobRes = await query(
                    `SELECT technician_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                    [req.params.id, req.user.organizationId]
                );
                if (jobRes.rows.length === 0 || jobRes.rows[0].technician_id !== req.user.technicianId) {
                    return res.status(403).json({
                        success: false,
                        message: 'Access denied. You can only view activity for jobs assigned to you.',
                    });
                }
            }

            const timeline = await jobActivityService.getActivitiesForJob({
                organizationId: req.user.organizationId,
                jobId: req.params.id,
            });

            return apiResponse.success(res, 'Activity timeline retrieved successfully', timeline);
        } catch (error) {
            next(error);
        }
    }

    async getAssetPassport(req, res, next) {
        try {
            const passport = await assetService.getAssetPassport({
                organizationId: req.user.organizationId,
                assetId: req.params.id,
            });

            return apiResponse.success(res, 'Asset Service Passport retrieved successfully', passport);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new TechnicianController();