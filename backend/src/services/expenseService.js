const { query } = require('../config/db');
const { ValidationError, NotFoundError, ForbiddenError } = require('../utils/errors');
const logger = require('../utils/logger');
const { getIo } = require('../utils/socket');

class ExpenseService {
    async createExpense({
        organizationId,
        technicianId,
        categoryId,
        amount,
        expenseDate,
        description,
        receiptMediaId,
        receiptUrl,
        noReceiptReason,
        jobId,
        userId,
    }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!technicianId) throw new ValidationError('Technician ID is required.');
        if (!categoryId) throw new ValidationError('Expense category is required.');

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new ValidationError('Expense amount must be a positive number.');
        }

        if (!expenseDate) {
            throw new ValidationError('Expense date is required.');
        }

        const hasReceipt = !!(receiptMediaId || (receiptUrl && receiptUrl.trim()));
        const hasReason = !!(noReceiptReason && noReceiptReason.trim());

        if (!hasReceipt && !hasReason) {
            throw new ValidationError('A receipt upload or a justification reason is required when submitting an expense.');
        }

        const catRes = await query(
            `SELECT id, name FROM expense_categories 
             WHERE id = $1 AND (organization_id IS NULL OR organization_id = $2) AND is_active = true LIMIT 1`,
            [categoryId, organizationId]
        );
        if (catRes.rows.length === 0) {
            throw new NotFoundError('Expense category not found or inactive.');
        }

        const techRes = await query(
            `SELECT id, user_id, name FROM technicians WHERE id = $1 AND organization_id = $2 LIMIT 1`,
            [technicianId, organizationId]
        );
        if (techRes.rows.length === 0) {
            throw new NotFoundError('Technician not found in this organization.');
        }

        if (jobId) {
            const jobRes = await query(
                `SELECT id FROM jobs WHERE id = $1 AND organization_id = $2 LIMIT 1`,
                [jobId, organizationId]
            );
            if (jobRes.rows.length === 0) {
                throw new NotFoundError('Referenced job not found in this organization.');
            }
        }

        const res = await query(
            `INSERT INTO expenses (
                organization_id, category_id, technician_id, amount,
                expense_date, description, receipt_media_id, receipt_url,
                no_receipt_reason, status, job_id, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING', $10, NOW(), NOW())
            RETURNING *`,
            [
                organizationId,
                categoryId,
                technicianId,
                numAmount,
                new Date(expenseDate).toISOString().split('T')[0],
                description ? description.trim() : null,
                receiptMediaId || null,
                receiptUrl || null,
                hasReason ? noReceiptReason.trim() : null,
                jobId || null,
            ]
        );

        const createdExpense = res.rows[0];
        try {
            const admins = await query(
                `SELECT id FROM users WHERE organization_id = $1 AND role IN ('OWNER', 'ADMIN') AND status = 'ACTIVE'`,
                [organizationId]
            );
            const techName = techRes.rows[0]?.name || 'Technician';
            for (const admin of admins.rows) {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                    ) VALUES ($1, $2, 'INFO', 'New Expense Submitted', $3, 'EXPENSE', $4, NOW())`,
                    [organizationId, admin.id, `${techName} submitted an expense of ₹${numAmount} for review`, createdExpense.id]
                );
            }
        } catch (e) {
            logger.warn('Failed to notify admins of new expense:', e.message);
        }

        return this.formatExpense({
            ...createdExpense,
            category_name: catRes.rows[0].name,
            technician_name: techRes.rows[0].name,
        });
    }

    async listExpenses({
        organizationId,
        technicianId,
        status,
        categoryId,
        jobId,
        from,
        to,
        page = 1,
        limit = 20,
    }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;
        const conditions = ['e.organization_id = $1'];
        const params = [organizationId];

        if (technicianId) {
            params.push(technicianId);
            conditions.push(`e.technician_id = $${params.length}`);
        }

        if (status && typeof status === 'string' && status.trim()) {
            params.push(status.trim().toUpperCase());
            conditions.push(`e.status = $${params.length}`);
        }

        if (categoryId) {
            params.push(categoryId);
            conditions.push(`e.category_id = $${params.length}`);
        }

        if (jobId) {
            params.push(jobId);
            conditions.push(`e.job_id = $${params.length}`);
        }

        if (from) {
            params.push(new Date(from).toISOString().split('T')[0]);
            conditions.push(`e.expense_date >= $${params.length}`);
        }

        if (to) {
            params.push(new Date(to).toISOString().split('T')[0]);
            conditions.push(`e.expense_date <= $${params.length}`);
        }

        const whereSql = conditions.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM expenses e WHERE ${whereSql}`,
            params
        );
        const total = countRes.rows[0]?.total || 0;
        const totalPages = Math.ceil(total / limitNum) || 1;

        params.push(limitNum);
        const limitIdx = params.length;
        params.push(offset);
        const offsetIdx = params.length;

        const dataRes = await query(
            `SELECT 
                e.*,
                ec.name as category_name,
                t.name as technician_name,
                u.full_name as approved_by_name,
                j.job_number,
                jm.storage_url as media_storage_url,
                jm.original_filename as media_filename
            FROM expenses e
            JOIN expense_categories ec ON ec.id = e.category_id
            JOIN technicians t ON t.id = e.technician_id
            LEFT JOIN users u ON u.id = e.approved_by
            LEFT JOIN jobs j ON j.id = e.job_id
            LEFT JOIN job_media jm ON jm.id = e.receipt_media_id
            WHERE ${whereSql}
            ORDER BY e.expense_date DESC, e.created_at DESC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
            params
        );

        return {
            items: dataRes.rows.map((r) => this.formatExpense(r)),
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages,
            },
        };
    }

    async getExpenseById({ organizationId, expenseId, technicianId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!expenseId) throw new ValidationError('Expense ID is required.');

        const params = [expenseId, organizationId];
        let techFilter = '';
        if (technicianId) {
            params.push(technicianId);
            techFilter = `AND e.technician_id = $3`;
        }

        const res = await query(
            `SELECT 
                e.*,
                ec.name as category_name,
                t.name as technician_name,
                u.full_name as approved_by_name,
                j.job_number,
                jm.storage_url as media_storage_url,
                jm.original_filename as media_filename
            FROM expenses e
            JOIN expense_categories ec ON ec.id = e.category_id
            JOIN technicians t ON t.id = e.technician_id
            LEFT JOIN users u ON u.id = e.approved_by
            LEFT JOIN jobs j ON j.id = e.job_id
            LEFT JOIN job_media jm ON jm.id = e.receipt_media_id
            WHERE e.id = $1 AND e.organization_id = $2 ${techFilter}
            LIMIT 1`,
            params
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Expense not found.');
        }

        return this.formatExpense(res.rows[0]);
    }

    async approveExpense({ organizationId, expenseId, approverUserId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!expenseId) throw new ValidationError('Expense ID is required.');

        const expRes = await query(
            `SELECT e.*, t.user_id as tech_user_id, t.name as tech_name
             FROM expenses e
             JOIN technicians t ON t.id = e.technician_id
             WHERE e.id = $1 AND e.organization_id = $2
             FOR UPDATE`,
            [expenseId, organizationId]
        );

        if (expRes.rows.length === 0) {
            throw new NotFoundError('Expense not found.');
        }

        const expense = expRes.rows[0];
        if (expense.status !== 'PENDING') {
            throw new ValidationError(`Cannot approve an expense that is already ${expense.status}. Only PENDING expenses can be approved.`);
        }

        const updateRes = await query(
            `UPDATE expenses 
             SET status = 'APPROVED',
                 approved_by = $1,
                 approved_at = NOW(),
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3
             RETURNING *`,
            [approverUserId || null, expenseId, organizationId]
        );

        const updatedExpense = updateRes.rows[0];
        if (expense.tech_user_id) {
            try {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                    ) VALUES ($1, $2, 'SUCCESS', 'Expense Approved', $3, 'EXPENSE', $4, NOW())`,
                    [
                        organizationId,
                        expense.tech_user_id,
                        `Your expense of ₹${parseFloat(expense.amount).toFixed(2)} has been approved.`,
                        expenseId,
                    ]
                );
            } catch (e) {
                logger.warn('Failed to notify technician of approved expense:', e.message);
            }
        }

        const io = getIo();
        if (io) {
            io.to(`org:${organizationId}`).emit('expense.status_updated', {
                expenseId,
                status: 'APPROVED',
            });
        }

        return this.formatExpense({
            ...updatedExpense,
            technician_name: expense.tech_name,
        });
    }

    async rejectExpense({ organizationId, expenseId, rejectionReason, approverUserId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!expenseId) throw new ValidationError('Expense ID is required.');

        const reason = (rejectionReason || '').trim();
        if (!reason) {
            throw new ValidationError('Rejection reason is mandatory when rejecting an expense.');
        }

        const expRes = await query(
            `SELECT e.*, t.user_id as tech_user_id, t.name as tech_name
             FROM expenses e
             JOIN technicians t ON t.id = e.technician_id
             WHERE e.id = $1 AND e.organization_id = $2
             FOR UPDATE`,
            [expenseId, organizationId]
        );

        if (expRes.rows.length === 0) {
            throw new NotFoundError('Expense not found.');
        }

        const expense = expRes.rows[0];
        if (expense.status !== 'PENDING') {
            throw new ValidationError(`Cannot reject an expense that is already ${expense.status}. Only PENDING expenses can be rejected.`);
        }

        const updateRes = await query(
            `UPDATE expenses 
             SET status = 'REJECTED',
                 rejection_reason = $1,
                 approved_by = $2,
                 approved_at = NOW(),
                 updated_at = NOW()
             WHERE id = $3 AND organization_id = $4
             RETURNING *`,
            [reason, approverUserId || null, expenseId, organizationId]
        );

        const updatedExpense = updateRes.rows[0];
        if (expense.tech_user_id) {
            try {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                    ) VALUES ($1, $2, 'WARNING', 'Expense Rejected', $3, 'EXPENSE', $4, NOW())`,
                    [
                        organizationId,
                        expense.tech_user_id,
                        `Your expense of ₹${parseFloat(expense.amount).toFixed(2)} was rejected. Reason: ${reason}`,
                        expenseId,
                    ]
                );
            } catch (e) {
                logger.warn('Failed to notify technician of rejected expense:', e.message);
            }
        }

        const io = getIo();
        if (io) {
            io.to(`org:${organizationId}`).emit('expense.status_updated', {
                expenseId,
                status: 'REJECTED',
                reason,
            });
        }

        return this.formatExpense({
            ...updatedExpense,
            technician_name: expense.tech_name,
        });
    }

    async getExpenseSummary({ organizationId, from, to, format }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const conditions = ['e.organization_id = $1'];
        const params = [organizationId];

        if (from) {
            params.push(new Date(from).toISOString().split('T')[0]);
            conditions.push(`e.expense_date >= $${params.length}`);
        }

        if (to) {
            params.push(new Date(to).toISOString().split('T')[0]);
            conditions.push(`e.expense_date <= $${params.length}`);
        }

        const whereSql = conditions.join(' AND ');
        const catRes = await query(
            `SELECT 
                ec.id as category_id,
                ec.name as category_name,
                COUNT(e.id)::int as count,
                COALESCE(SUM(e.amount), 0)::numeric(12,2) as total_amount,
                COALESCE(SUM(CASE WHEN e.status = 'APPROVED' THEN e.amount ELSE 0 END), 0)::numeric(12,2) as approved_amount,
                COALESCE(SUM(CASE WHEN e.status = 'PENDING' THEN e.amount ELSE 0 END), 0)::numeric(12,2) as pending_amount
            FROM expenses e
            JOIN expense_categories ec ON ec.id = e.category_id
            WHERE ${whereSql}
            GROUP BY ec.id, ec.name
            ORDER BY total_amount DESC`,
            params
        );

        const techRes = await query(
            `SELECT 
                t.id as technician_id,
                t.name as technician_name,
                COUNT(e.id)::int as count,
                COALESCE(SUM(e.amount), 0)::numeric(12,2) as total_amount,
                COALESCE(SUM(CASE WHEN e.status = 'APPROVED' THEN e.amount ELSE 0 END), 0)::numeric(12,2) as approved_amount,
                COALESCE(SUM(CASE WHEN e.status = 'PENDING' THEN e.amount ELSE 0 END), 0)::numeric(12,2) as pending_amount
            FROM expenses e
            JOIN technicians t ON t.id = e.technician_id
            WHERE ${whereSql}
            GROUP BY t.id, t.name
            ORDER BY total_amount DESC`,
            params
        );

        const statusRes = await query(
            `SELECT 
                status,
                COUNT(id)::int as count,
                COALESCE(SUM(amount), 0)::numeric(12,2) as total_amount
            FROM expenses e
            WHERE ${whereSql}
            GROUP BY status`,
            params
        );

        const monthlyRes = await query(
            `SELECT 
                TO_CHAR(e.expense_date, 'YYYY-MM') as month,
                COUNT(e.id)::int as count,
                COALESCE(SUM(e.amount), 0)::numeric(12,2) as total_amount,
                COALESCE(SUM(CASE WHEN e.status = 'APPROVED' THEN e.amount ELSE 0 END), 0)::numeric(12,2) as approved_amount
            FROM expenses e
            WHERE ${whereSql}
            GROUP BY TO_CHAR(e.expense_date, 'YYYY-MM')
            ORDER BY month ASC`,
            params
        );

        const incomeParams = [organizationId];
        const incomeConditions = ['p.organization_id = $1', "p.status = 'CAPTURED'"];
        if (from) {
            incomeParams.push(new Date(from).toISOString());
            incomeConditions.push(`p.captured_at >= $${incomeParams.length}`);
        }
        if (to) {
            const toDate = new Date(to);
            toDate.setHours(23, 59, 59, 999);
            incomeParams.push(toDate.toISOString());
            incomeConditions.push(`p.captured_at <= $${incomeParams.length}`);
        }

        const incomeRes = await query(
            `SELECT COALESCE(SUM(amount), 0)::numeric(12,2) as total_income, COUNT(id)::int as payment_count
             FROM payments p
             WHERE ${incomeConditions.join(' AND ')}`,
            incomeParams
        );

        const invParams = [organizationId];
        const invConditions = ['i.organization_id = $1', "i.status NOT IN ('CANCELLED', 'DRAFT')"];
        if (from) {
            invParams.push(new Date(from).toISOString());
            invConditions.push(`i.created_at >= $${invParams.length}`);
        }
        if (to) {
            const toDate = new Date(to);
            toDate.setHours(23, 59, 59, 999);
            invParams.push(toDate.toISOString());
            invConditions.push(`i.created_at <= $${invParams.length}`);
        }

        const invRes = await query(
            `SELECT COALESCE(SUM(total_amount), 0)::numeric(12,2) as total_invoiced, COUNT(id)::int as invoice_count
             FROM invoices i
             WHERE ${invConditions.join(' AND ')}`,
            invParams
        );

        const totalExpenses = statusRes.rows.reduce((sum, r) => sum + parseFloat(r.total_amount), 0);
        const approvedExpenses = parseFloat(
            statusRes.rows.find((r) => r.status === 'APPROVED')?.total_amount || 0
        );
        const pendingExpenses = parseFloat(
            statusRes.rows.find((r) => r.status === 'PENDING')?.total_amount || 0
        );
        const rejectedExpenses = parseFloat(
            statusRes.rows.find((r) => r.status === 'REJECTED')?.total_amount || 0
        );

        const totalIncome = parseFloat(incomeRes.rows[0]?.total_income || 0);
        const totalInvoiced = parseFloat(invRes.rows[0]?.total_invoiced || 0);
        const netProfit = totalIncome - approvedExpenses;

        const summaryData = {
            categories: catRes.rows.map((r) => ({
                id: r.category_id,
                name: r.category_name,
                count: r.count,
                totalAmount: parseFloat(r.total_amount),
                approvedAmount: parseFloat(r.approved_amount),
                pendingAmount: parseFloat(r.pending_amount),
            })),
            technicians: techRes.rows.map((r) => ({
                id: r.technician_id,
                name: r.technician_name,
                count: r.count,
                totalAmount: parseFloat(r.total_amount),
                approvedAmount: parseFloat(r.approved_amount),
                pendingAmount: parseFloat(r.pending_amount),
            })),
            monthly: monthlyRes.rows.map((r) => ({
                month: r.month,
                count: r.count,
                totalAmount: parseFloat(r.total_amount),
                approvedAmount: parseFloat(r.approved_amount),
            })),
            statusTotals: {
                total: totalExpenses,
                approved: approvedExpenses,
                pending: pendingExpenses,
                rejected: rejectedExpenses,
                totalCount: statusRes.rows.reduce((sum, r) => sum + r.count, 0),
            },
            financialComparison: {
                totalIncome,
                totalInvoiced,
                totalExpenses,
                approvedExpenses,
                netProfit,
                paymentCount: incomeRes.rows[0]?.payment_count || 0,
                invoiceCount: invRes.rows[0]?.invoice_count || 0,
            },
            dateRange: {
                from: from || null,
                to: to || null,
            },
        };

        if (format === 'csv') {
            const csvRows = [
                ['OpsPilot Financial & Expense Report'],
                [`Date Range: ${from || 'All time'} to ${to || 'Present'}`],
                [],
                ['FINANCIAL OVERVIEW (INR)'],
                ['Metric', 'Amount (INR)'],
                ['Total Collected Income (Payments)', totalIncome.toFixed(2)],
                ['Total Invoiced Revenue', totalInvoiced.toFixed(2)],
                ['Approved Operating Expenses', approvedExpenses.toFixed(2)],
                ['Pending Operating Expenses', pendingExpenses.toFixed(2)],
                ['Total Logged Expenses', totalExpenses.toFixed(2)],
                ['Net Operational Profit (Income - Approved Expenses)', netProfit.toFixed(2)],
                [],
                ['EXPENSES BY CATEGORY'],
                ['Category', 'Count', 'Total Amount', 'Approved Amount', 'Pending Amount'],
                ...summaryData.categories.map((c) => [
                    `"${c.name}"`,
                    c.count,
                    c.totalAmount.toFixed(2),
                    c.approvedAmount.toFixed(2),
                    c.pendingAmount.toFixed(2),
                ]),
                [],
                ['EXPENSES BY TECHNICIAN'],
                ['Technician', 'Count', 'Total Amount', 'Approved Amount', 'Pending Amount'],
                ...summaryData.technicians.map((t) => [
                    `"${t.name}"`,
                    t.count,
                    t.totalAmount.toFixed(2),
                    t.approvedAmount.toFixed(2),
                    t.pendingAmount.toFixed(2),
                ]),
            ];

            return {
                isCsv: true,
                csv: csvRows.map((r) => r.join(',')).join('\n'),
            };
        }

        return summaryData;
    }

    async listCategories({ organizationId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const res = await query(
            `SELECT id, organization_id, name, is_active, created_at
             FROM expense_categories
             WHERE (organization_id IS NULL OR organization_id = $1) AND is_active = true
             ORDER BY organization_id NULLS FIRST, name ASC`,
            [organizationId]
        );

        return res.rows.map((r) => ({
            id: r.id,
            name: r.name,
            isSystem: r.organization_id === null,
            organizationId: r.organization_id,
        }));
    }

    async createCategory({ organizationId, name }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!name || !name.trim()) throw new ValidationError('Category name is required.');

        const normName = name.trim();
        const dupRes = await query(
            `SELECT id FROM expense_categories 
             WHERE (organization_id = $1 OR organization_id IS NULL) AND LOWER(name) = LOWER($2) LIMIT 1`,
            [organizationId, normName]
        );
        if (dupRes.rows.length > 0) {
            throw new ValidationError(`Expense category "${normName}" already exists.`);
        }

        const res = await query(
            `INSERT INTO expense_categories (organization_id, name, is_active, created_at, updated_at)
             VALUES ($1, $2, true, NOW(), NOW())
             RETURNING *`,
            [organizationId, normName]
        );

        return {
            id: res.rows[0].id,
            name: res.rows[0].name,
            isSystem: false,
            organizationId: res.rows[0].organization_id,
        };
    }

    formatExpense(row) {
        if (!row) return null;
        return {
            id: row.id,
            organizationId: row.organization_id || row.organizationId,
            categoryId: row.category_id || row.categoryId,
            categoryName: row.category_name || row.categoryName || null,
            technicianId: row.technician_id || row.technicianId,
            technicianName: row.technician_name || row.technicianName || null,
            amount: parseFloat(row.amount || 0),
            expenseDate: row.expense_date || row.expenseDate,
            description: row.description || '',
            receiptMediaId: row.receipt_media_id || row.receiptMediaId || null,
            receiptUrl: row.media_storage_url || row.receipt_url || row.receiptUrl || null,
            receiptFilename: row.media_filename || null,
            noReceiptReason: row.no_receipt_reason || row.noReceiptReason || null,
            status: row.status,
            rejectionReason: row.rejection_reason || row.rejectionReason || null,
            jobId: row.job_id || row.jobId || null,
            jobNumber: row.job_number || row.jobNumber || null,
            approvedBy: row.approved_by || row.approvedBy || null,
            approvedByName: row.approved_by_name || null,
            approvedAt: row.approved_at || row.approvedAt || null,
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt,
        };
    }
}

module.exports = new ExpenseService();