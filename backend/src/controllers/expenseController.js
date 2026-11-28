const expenseService = require('../services/expenseService');
const storageService = require('../services/storageService');
const { query } = require('../config/db');
const apiResponse = require('../utils/apiResponse');
const { ValidationError, ForbiddenError } = require('../utils/errors');

class ExpenseController {
    async create(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            let technicianId = req.user.technicianId;

            if (!technicianId) {
                const techRes = await query(
                    `SELECT id FROM technicians WHERE user_id = $1 AND organization_id = $2 LIMIT 1`,
                    [req.user.id, organizationId]
                );
                if (techRes.rows.length > 0) {
                    technicianId = techRes.rows[0].id;
                }
            }

            if (!technicianId) {
                throw new ForbiddenError('Only registered technicians can log field expenses.');
            }

            let receiptMediaId = req.body.receiptMediaId;
            let receiptUrl = req.body.receiptUrl;

            if (req.body.receiptFile && !receiptMediaId) {
                const fileData = req.body.receiptFile;
                try {
                    const storageResult = await storageService.saveFile({
                        organizationId,
                        jobId: req.body.jobId || null,
                        stage: 'RECEIPT',
                        originalFilename: fileData.originalFilename || `receipt-${Date.now()}.jpg`,
                        mimeType: fileData.mimeType || 'image/jpeg',
                        base64Data: fileData.base64Data,
                        buffer: fileData.buffer,
                    });

                    const mediaRes = await query(
                        `INSERT INTO job_media (
                            organization_id, job_id, uploaded_by, media_type, stage, storage_key, storage_url,
                            original_filename, mime_type, file_size, captured_at, created_at
                        ) VALUES ($1, $2, $3, 'IMAGE', 'OTHER', $4, $5, $6, $7, $8, NOW(), NOW())
                        RETURNING id, storage_url`,
                        [
                            organizationId,
                            req.body.jobId || null,
                            req.user.id,
                            storageResult.storageKey,
                            storageResult.storageUrl,
                            storageResult.originalFilename,
                            storageResult.mimeType,
                            storageResult.fileSize,
                        ]
                    );
                    if (mediaRes.rows.length > 0) {
                        receiptMediaId = mediaRes.rows[0].id;
                        receiptUrl = mediaRes.rows[0].storage_url;
                    }
                } catch (err) { }
            }

            const expense = await expenseService.createExpense({
                organizationId,
                technicianId,
                categoryId: req.body.categoryId,
                amount: req.body.amount,
                expenseDate: req.body.expenseDate,
                description: req.body.description,
                receiptMediaId,
                receiptUrl,
                noReceiptReason: req.body.noReceiptReason,
                jobId: req.body.jobId,
                userId: req.user.id,
            });

            return apiResponse.created(res, 'Expense submitted for review', expense);
        } catch (err) {
            next(err);
        }
    }

    async list(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const isTechnician = req.user.role === 'TECHNICIAN';

            let technicianId = null;
            if (isTechnician) {
                technicianId = req.user.technicianId;
                if (!technicianId) {
                    const techRes = await query(
                        `SELECT id FROM technicians WHERE user_id = $1 AND organization_id = $2 LIMIT 1`,
                        [req.user.id, organizationId]
                    );
                    technicianId = techRes.rows[0]?.id || null;
                }
            } else if (req.query.technicianId) {
                technicianId = req.query.technicianId;
            }

            const { status, categoryId, jobId, from, to, page, limit } = req.query;

            const result = await expenseService.listExpenses({
                organizationId,
                technicianId,
                status,
                categoryId,
                jobId,
                from,
                to,
                page,
                limit,
            });

            return apiResponse.success(res, 'Expenses retrieved successfully', result.items, 200, result.pagination);
        } catch (err) {
            next(err);
        }
    }

    async getById(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const isTechnician = req.user.role === 'TECHNICIAN';
            let technicianId = null;
            if (isTechnician) {
                technicianId = req.user.technicianId;
            }

            const expense = await expenseService.getExpenseById({
                organizationId,
                expenseId: req.params.id,
                technicianId,
            });

            return apiResponse.success(res, 'Expense details retrieved', expense);
        } catch (err) {
            next(err);
        }
    }

    async approve(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const expense = await expenseService.approveExpense({
                organizationId,
                expenseId: req.params.id,
                approverUserId: req.user.id,
            });
            return apiResponse.success(res, 'Expense approved successfully', expense);
        } catch (err) {
            next(err);
        }
    }

    async reject(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const rejectionReason = req.body.rejectionReason;
            const expense = await expenseService.rejectExpense({
                organizationId,
                expenseId: req.params.id,
                rejectionReason,
                approverUserId: req.user.id,
            });
            return apiResponse.success(res, 'Expense rejected', expense);
        } catch (err) {
            next(err);
        }
    }

    async getSummary(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { from, to, format } = req.query;
            const result = await expenseService.getExpenseSummary({
                organizationId,
                from,
                to,
                format,
            });

            if (result.isCsv) {
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename="expense-summary-${Date.now()}.csv"`);
                return res.status(200).send(result.csv);
            }

            return apiResponse.success(res, 'Expense summary generated successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async getCategories(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const categories = await expenseService.listCategories({ organizationId });
            return apiResponse.success(res, 'Categories retrieved successfully', categories);
        } catch (err) {
            next(err);
        }
    }

    async createCategory(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const category = await expenseService.createCategory({
                organizationId,
                name: req.body.name,
            });
            return apiResponse.created(res, 'Category created successfully', category);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new ExpenseController();