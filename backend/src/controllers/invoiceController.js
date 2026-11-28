const invoiceService = require('../services/invoiceService');

class InvoiceController {
    async generateFromJob(req, res, next) {
        try {
            const { jobId } = req.params;
            const organizationId = req.user.organizationId;
            const createdBy = req.user.id;

            const invoice = await invoiceService.generateFromJob({
                organizationId,
                jobId,
                createdBy,
                userRole: req.user.role,
                technicianId: req.user.technicianId,
            });

            return res.status(201).json({
                success: true,
                message: 'Invoice created successfully from job',
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async generateFromQuotation(req, res, next) {
        try {
            const { quotationId } = req.params;
            const organizationId = req.user.organizationId;
            const createdBy = req.user.id;

            const invoice = await invoiceService.generateFromQuotation({
                organizationId,
                quotationId,
                createdBy,
                userRole: req.user.role,
            });

            return res.status(201).json({
                success: true,
                message: 'Invoice created successfully from quotation',
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async createInvoice(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const createdBy = req.user.id;

            const invoice = await invoiceService.createInvoice({
                organizationId,
                createdBy,
                ...req.body,
            });

            return res.status(201).json({
                success: true,
                message: 'Invoice created successfully',
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async updateDraft(req, res, next) {
        try {
            const { id: invoiceId } = req.params;
            const organizationId = req.user.organizationId;

            const invoice = await invoiceService.updateDraft({
                organizationId,
                invoiceId,
                ...req.body,
            });

            return res.status(200).json({
                success: true,
                message: 'Invoice updated successfully',
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async finalizeInvoice(req, res, next) {
        try {
            const { id: invoiceId } = req.params;
            const organizationId = req.user.organizationId;
            const userId = req.user.id;

            const invoice = await invoiceService.finalizeInvoice({
                organizationId,
                invoiceId,
                userId,
            });

            return res.status(200).json({
                success: true,
                message: `Invoice finalized with official number: ${invoice.invoice_number}`,
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async getInvoiceById(req, res, next) {
        try {
            const { id: invoiceId } = req.params;
            const organizationId = req.user.organizationId;

            const invoice = await invoiceService.getInvoiceById({
                organizationId,
                invoiceId,
            });

            return res.status(200).json({
                success: true,
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }

    async listInvoices(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { status, customerId, jobId, search, page, limit } = req.query;

            const result = await invoiceService.listInvoices({
                organizationId,
                status,
                customerId,
                jobId,
                search,
                page: page ? parseInt(page, 10) : 1,
                limit: limit ? parseInt(limit, 10) : 20,
            });

            return res.status(200).json({
                success: true,
                data: result.data,
                pagination: result.pagination,
            });
        } catch (err) {
            next(err);
        }
    }

    async voidInvoice(req, res, next) {
        try {
            const { id: invoiceId } = req.params;
            const organizationId = req.user.organizationId;
            const { reason } = req.body;

            const invoice = await invoiceService.voidInvoice({
                organizationId,
                invoiceId,
                reason,
            });

            return res.status(200).json({
                success: true,
                message: 'Invoice voided successfully',
                data: invoice,
            });
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new InvoiceController();