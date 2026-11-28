const quotationService = require('../services/quotationService');
const apiResponse = require('../utils/apiResponse');

class QuotationController {
    async list(req, res, next) {
        try {
            const { search, status, customerId, requestId, page, limit } = req.query;
            const result = await quotationService.listQuotations({
                organizationId: req.user.organizationId,
                search,
                status,
                customerId,
                requestId,
                page,
                limit,
            });
            return apiResponse.success(res, 'Quotations retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const quotation = await quotationService.getQuotationById({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userRole: req.user.role,
                technicianId: req.user.technicianId,
            });
            return apiResponse.success(res, 'Quotation retrieved successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const quotation = await quotationService.createQuotation({
                organizationId: req.user.organizationId,
                userId: req.user.id,
                data: req.body,
            });
            return apiResponse.created(res, 'Quotation created successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const quotation = await quotationService.updateQuotation({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userId: req.user.id,
                data: req.body,
            });
            return apiResponse.success(res, 'Quotation updated successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async send(req, res, next) {
        try {
            const quotation = await quotationService.sendQuotation({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userId: req.user.id,
            });
            return apiResponse.success(res, 'Quotation sent successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async accept(req, res, next) {
        try {
            const { notes } = req.body;
            const quotation = await quotationService.acceptQuotation({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userId: req.user.id,
                notes,
            });
            return apiResponse.success(res, 'Quotation accepted successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async reject(req, res, next) {
        try {
            const { reason } = req.body;
            const quotation = await quotationService.rejectQuotation({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userId: req.user.id,
                reason,
            });
            return apiResponse.success(res, 'Quotation rejected successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async convertToJob(req, res, next) {
        try {
            const { scheduledAt, technicianId, internalNotes } = req.body;
            const job = await quotationService.convertToJob({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
                userId: req.user.id,
                scheduledAt,
                technicianId,
                internalNotes,
            });
            return apiResponse.created(res, 'Quotation converted to job successfully', job);
        } catch (error) {
            next(error);
        }
    }

    async calculate(req, res, next) {
        try {
            const { items, discountType, discountValue, taxRate } = req.body;
            const result = quotationService.calculateTotals(items, discountType, discountValue, taxRate);
            return apiResponse.success(res, 'Totals calculated successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const result = await quotationService.deleteQuotation({
                organizationId: req.user.organizationId,
                quotationId: req.params.id,
            });
            return apiResponse.success(res, result.message, null);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new QuotationController();