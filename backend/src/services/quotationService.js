const { query, getClient } = require('../config/db');
const { NotFoundError, ValidationError, ConflictError } = require('../utils/errors');

class QuotationService {
    calculateTotals(items = [], discountType = 'FIXED', discountValue = 0, taxRate = 18.0) {
        const parsedDiscountType = String(discountType || 'FIXED').toUpperCase();
        const parsedDiscountValue = parseFloat(discountValue) || 0;
        const parsedTaxRate = parseFloat(taxRate) !== undefined && !isNaN(parseFloat(taxRate)) ? parseFloat(taxRate) : 18.0;

        if (parsedDiscountValue < 0) {
            throw new ValidationError('Discount value cannot be negative.');
        }
        if (parsedTaxRate < 0 || parsedTaxRate > 100) {
            throw new ValidationError('Tax rate must be between 0% and 100%.');
        }

        const calculatedItems = (items || []).map((item, idx) => {
            const quantity = parseFloat(item.quantity);
            const unitPrice = parseFloat(item.unitPrice !== undefined ? item.unitPrice : item.unit_price);

            if (isNaN(quantity) || quantity <= 0) {
                throw new ValidationError(`Item ${idx + 1}: quantity must be a positive number.`);
            }
            if (isNaN(unitPrice) || unitPrice < 0) {
                throw new ValidationError(`Item ${idx + 1}: unit price cannot be negative.`);
            }

            const totalPrice = Math.round(quantity * unitPrice * 100) / 100;
            let rawType = (item.itemType || item.item_type || 'SERVICE').toUpperCase();
            if (rawType === 'LABOR') rawType = 'LABOUR';
            return {
                id: item.id,
                itemType: rawType,
                description: String(item.description || '').trim(),
                quantity,
                unitPrice,
                totalPrice,
                metadata: item.metadata || {},
            };
        });

        const subtotal = Math.round(calculatedItems.reduce((sum, item) => sum + item.totalPrice, 0) * 100) / 100;

        let discountAmount = 0;
        if (parsedDiscountType === 'PERCENTAGE') {
            if (parsedDiscountValue > 100) {
                throw new ValidationError('Discount percentage cannot exceed 100%.');
            }
            discountAmount = Math.round(subtotal * (parsedDiscountValue / 100) * 100) / 100;
        } else {
            if (parsedDiscountValue > subtotal) {
                throw new ValidationError(`Discount amount (${parsedDiscountValue}) cannot exceed subtotal (${subtotal}).`);
            }
            discountAmount = Math.round(parsedDiscountValue * 100) / 100;
        }

        const taxableBase = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
        const taxAmount = Math.round(taxableBase * (parsedTaxRate / 100) * 100) / 100;
        const totalAmount = Math.round((taxableBase + taxAmount) * 100) / 100;

        return {
            items: calculatedItems,
            subtotal,
            discountType: parsedDiscountType,
            discountValue: parsedDiscountValue,
            discountAmount,
            taxRate: parsedTaxRate,
            taxAmount,
            totalAmount,
        };
    }

    async generateQuotationNumber(client, organizationId) {
        const year = new Date().getFullYear();
        const prefix = `EST-${year}-%`;

        const res = await client.query(
            `SELECT quotation_number FROM quotations
            WHERE organization_id = $1 AND quotation_number LIKE $2
            ORDER BY quotation_number DESC LIMIT 1`,
            [organizationId, prefix]
        );

        let nextSeq = 1;
        if (res.rows.length > 0) {
            const lastNumber = res.rows[0].quotation_number;
            const parts = lastNumber.split('-');
            if (parts.length === 3) {
                const parsed = parseInt(parts[2], 10);
                if (!isNaN(parsed)) {
                    nextSeq = parsed + 1;
                }
            }
        }
        return `EST-${year}-${String(nextSeq).padStart(4, '0')}`;
    }

    async generateJobNumber(client, organizationId) {
        const year = new Date().getFullYear();
        const countRes = await client.query(
            `SELECT COUNT(*) as cnt FROM jobs
            WHERE organization_id = $1 AND EXTRACT(YEAR FROM created_at) = $2`,
            [organizationId, year]
        );
        const nextSeq = parseInt(countRes.rows[0].cnt, 10) + 1;
        return `JOB-${year}-${String(nextSeq).padStart(4, '0')}`;
    }

    async listQuotations({
        organizationId,
        search = '',
        status = '',
        customerId = '',
        requestId = '',
        page = 1,
        limit = 20,
    }) {
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const whereClauses = ['q.organization_id = $1'];
        const params = [organizationId];
        let paramIdx = 2;

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(q.quotation_number ILIKE $${paramIdx} OR q.title ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx} OR c.phone ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        if (status && status.trim()) {
            whereClauses.push(`q.status = $${paramIdx}`);
            params.push(status.trim().toUpperCase());
            paramIdx++;
        }

        if (customerId && customerId.trim()) {
            whereClauses.push(`q.customer_id = $${paramIdx}`);
            params.push(customerId.trim());
            paramIdx++;
        }

        if (requestId && requestId.trim()) {
            whereClauses.push(`q.request_id = $${paramIdx}`);
            params.push(requestId.trim());
            paramIdx++;
        }

        const whereSql = whereClauses.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM quotations q
            JOIN customers c ON c.id = q.customer_id
            WHERE ${whereSql}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT q.*,
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                sr.request_number,
                j.job_number,
                inv.invoice_number as converted_invoice_number,
                u.full_name as creator_name
            FROM quotations q
            JOIN customers c ON c.id = q.customer_id
            LEFT JOIN service_requests sr ON sr.id = q.request_id
            LEFT JOIN jobs j ON j.id = q.converted_to_job_id
            LEFT JOIN invoices inv ON inv.id = q.converted_to_invoice_id
            LEFT JOIN users u ON u.id = q.created_by
            WHERE ${whereSql}
            ORDER BY q.created_at DESC
            LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
            [...params, limitNum, offset]
        );

        return {
            data: dataRes.rows,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages,
            },
        };
    }

    async getQuotationById({ organizationId, quotationId, userRole = null, technicianId = null }) {
        const res = await query(
            `SELECT q.*,
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                c.address_line1 as customer_address, c.city as customer_city,
                sr.request_number, sr.title as request_title,
                j.id as linked_job_id, j.job_number as linked_job_number, j.technician_id as linked_technician_id,
                inv.id as linked_invoice_id, inv.invoice_number as linked_invoice_number,
                u.full_name as creator_name
            FROM quotations q
            JOIN customers c ON c.id = q.customer_id
            LEFT JOIN service_requests sr ON sr.id = q.request_id
            LEFT JOIN jobs j ON j.id = COALESCE(q.converted_to_job_id, q.job_id)
            LEFT JOIN invoices inv ON inv.id = q.converted_to_invoice_id
            LEFT JOIN users u ON u.id = q.created_by
            WHERE q.id = $1 AND q.organization_id = $2`,
            [quotationId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Quotation not found.');
        }

        const quotation = res.rows[0];
        if (userRole === 'TECHNICIAN') {
            if (!technicianId || quotation.linked_technician_id !== technicianId) {
                throw new NotFoundError('Quotation not found or access denied.');
            }
        }

        const itemsRes = await query(
            `SELECT * FROM quotation_items
            WHERE quotation_id = $1 AND organization_id = $2
            ORDER BY created_at ASC`,
            [quotationId, organizationId]
        );

        quotation.items = itemsRes.rows;
        return quotation;
    }

    async createQuotation({ organizationId, userId, data }) {
        const { customerId, requestId, jobId, title = 'Quotation Estimate', notes, expiryDate, discountType = 'FIXED', discountValue = 0, taxRate = 18.0, items = [], status = 'DRAFT' } = data;
        const custRes = await query(
            `SELECT id, name FROM customers WHERE id = $1 AND organization_id = $2 AND is_archived = FALSE`,
            [customerId, organizationId]
        );
        if (custRes.rows.length === 0) {
            throw new ValidationError('Customer not found or does not belong to your organization.');
        }

        if (requestId) {
            const reqRes = await query(
                `SELECT id, status FROM service_requests WHERE id = $1 AND organization_id = $2`,
                [requestId, organizationId]
            );
            if (reqRes.rows.length === 0) {
                throw new ValidationError('Linked service request not found or access denied.');
            }
        }

        const calculation = this.calculateTotals(items, discountType, discountValue, taxRate);
        const initialStatus = ['DRAFT', 'SENT'].includes(String(status).toUpperCase())
            ? String(status).toUpperCase()
            : 'DRAFT';

        if (initialStatus === 'SENT' && calculation.items.length === 0) {
            throw new ValidationError('Cannot send an empty quotation. Please add at least one item.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const quoteNumber = await this.generateQuotationNumber(client, organizationId);
            const quoteRes = await client.query(
                `INSERT INTO quotations (
                    organization_id, quotation_number, customer_id, request_id, job_id,
                    title, status, issue_date, expiry_date, notes,
                    subtotal, discount_type, discount_value, discount_amount,
                    tax_rate, tax_amount, total_amount, currency,
                    created_by, created_at, updated_at
                ) VALUES (
                    $1, $2, $3, $4, $5,
                    $6, $7, CURRENT_DATE, $8, $9,
                    $10, $11, $12, $13,
                    $14, $15, $16, 'INR',
                    $17, NOW(), NOW()
                ) RETURNING *`,
                [ organizationId, quoteNumber, customerId, requestId || null, jobId || null, title.trim(), initialStatus, expiryDate || null, notes || null, calculation.subtotal, calculation.discountType, calculation.discountValue, calculation.discountAmount, calculation.taxRate, calculation.taxAmount, calculation.totalAmount, userId || null ]
            );

            const createdQuote = quoteRes.rows[0];
            for (const it of calculation.items) {
                await client.query(
                    `INSERT INTO quotation_items (
                        organization_id, quotation_id, item_type, description,
                        quantity, unit_price, total_price, metadata, created_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
                    [ organizationId, createdQuote.id, it.itemType, it.description, it.quantity, it.unitPrice, it.totalPrice, JSON.stringify(it.metadata || {}) ]
                );
            }

            if (requestId) {
                await client.query(
                    `UPDATE service_requests
                    SET status = 'QUOTATION_REQUIRED', updated_at = NOW()
                    WHERE id = $1 AND organization_id = $2 AND status = 'NEW'`,
                    [requestId, organizationId]
                );
            }

            await client.query('COMMIT');
            return await this.getQuotationById({ organizationId, quotationId: createdQuote.id });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async updateQuotation({ organizationId, quotationId, userId, data }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const existingRes = await client.query(
                `SELECT * FROM quotations WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [quotationId, organizationId]
            );

            if (existingRes.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const existing = existingRes.rows[0];
            if (existing.status !== 'DRAFT') {
                throw new ValidationError(`Only DRAFT quotations can be edited. Current status is ${existing.status}.`);
            }

            const title = data.title !== undefined ? data.title.trim() : existing.title;
            const notes = data.notes !== undefined ? data.notes : existing.notes;
            const expiryDate = data.expiryDate !== undefined ? data.expiryDate || null : existing.expiry_date;
            const discountType = data.discountType || existing.discount_type;
            const discountValue = data.discountValue !== undefined ? data.discountValue : existing.discount_value;
            const taxRate = data.taxRate !== undefined ? data.taxRate : existing.tax_rate;

            let itemsToUse = data.items;
            if (itemsToUse === undefined) {
                const currentItemsRes = await client.query(
                    `SELECT item_type as "itemType", description, quantity, unit_price as "unitPrice", metadata
                    FROM quotation_items WHERE quotation_id = $1 AND organization_id = $2`,
                    [quotationId, organizationId]
                );
                itemsToUse = currentItemsRes.rows;
            }

            const calculation = this.calculateTotals(itemsToUse, discountType, discountValue, taxRate);
            await client.query(
                `UPDATE quotations SET
                    title = $1, notes = $2, expiry_date = $3,
                    subtotal = $4, discount_type = $5, discount_value = $6, discount_amount = $7,
                    tax_rate = $8, tax_amount = $9, total_amount = $10, updated_at = NOW()
                WHERE id = $11 AND organization_id = $12`,
                [ title, notes, expiryDate, calculation.subtotal, calculation.discountType, calculation.discountValue, calculation.discountAmount, calculation.taxRate, calculation.taxAmount, calculation.totalAmount, quotationId, organizationId ]
            );

            if (data.items !== undefined) {
                await client.query(
                    `DELETE FROM quotation_items WHERE quotation_id = $1 AND organization_id = $2`,
                    [quotationId, organizationId]
                );

                for (const it of calculation.items) {
                    await client.query(
                        `INSERT INTO quotation_items (
                            organization_id, quotation_id, item_type, description,
                            quantity, unit_price, total_price, metadata, created_at
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
                        [ organizationId, quotationId, it.itemType, it.description, it.quantity, it.unitPrice, it.totalPrice, JSON.stringify(it.metadata || {}) ]
                    );
                }
            }

            await client.query('COMMIT');
            return await this.getQuotationById({ organizationId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async sendQuotation({ organizationId, quotationId, userId }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `SELECT * FROM quotations WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [quotationId, organizationId]
            );

            if (res.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = res.rows[0];

            if (quote.status === 'SENT') {
                await client.query('COMMIT');
                return await this.getQuotationById({ organizationId, quotationId });
            }

            if (quote.status !== 'DRAFT') {
                throw new ValidationError(`Cannot send quotation in ${quote.status} status.`);
            }

            const itemsRes = await client.query(
                `SELECT COUNT(*) as count FROM quotation_items WHERE quotation_id = $1 AND organization_id = $2`,
                [quotationId, organizationId]
            );

            if (parseInt(itemsRes.rows[0].count, 10) === 0) {
                throw new ValidationError('Cannot send an empty quotation. Please add at least one line item.');
            }

            await client.query(
                `UPDATE quotations SET status = 'SENT', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
                [quotationId, organizationId]
            );

            await client.query('COMMIT');
            return await this.getQuotationById({ organizationId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async acceptQuotation({ organizationId, quotationId, userId, notes }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `SELECT * FROM quotations WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [quotationId, organizationId]
            );

            if (res.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = res.rows[0];

            if (quote.status === 'ACCEPTED') {
                await client.query('COMMIT');
                return await this.getQuotationById({ organizationId, quotationId });
            }

            if (quote.status === 'REJECTED') {
                throw new ValidationError('Cannot accept a rejected quotation.');
            }

            if (quote.status === 'EXPIRED') {
                throw new ValidationError('Cannot accept an expired quotation.');
            }

            if (quote.expiry_date) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const expiry = new Date(quote.expiry_date);
                expiry.setHours(0, 0, 0, 0);

                if (expiry < today) {
                    await client.query(
                        `UPDATE quotations SET status = 'EXPIRED', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
                        [quotationId, organizationId]
                    );
                    throw new ValidationError('This quotation has expired and can no longer be accepted.');
                }
            }

            await client.query(
                `UPDATE quotations SET
                    status = 'ACCEPTED',
                    accepted_at = NOW(),
                    customer_notes = COALESCE($1, customer_notes),
                    updated_at = NOW()
                WHERE id = $2 AND organization_id = $3`,
                [notes || null, quotationId, organizationId]
            );

            if (quote.request_id) {
                await client.query(
                    `UPDATE service_requests
                    SET status = 'APPROVED', updated_at = NOW()
                    WHERE id = $1 AND organization_id = $2 AND status NOT IN ('CONVERTED', 'CANCELLED', 'CLOSED')`,
                    [quote.request_id, organizationId]
                );
            }

            await client.query('COMMIT');
            return await this.getQuotationById({ organizationId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async rejectQuotation({ organizationId, quotationId, userId, reason }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `SELECT * FROM quotations WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [quotationId, organizationId]
            );

            if (res.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = res.rows[0];

            if (quote.status === 'REJECTED') {
                await client.query('COMMIT');
                return await this.getQuotationById({ organizationId, quotationId });
            }

            if (quote.status === 'ACCEPTED') {
                throw new ValidationError('Cannot reject an already accepted quotation.');
            }

            await client.query(
                `UPDATE quotations SET
                    status = 'REJECTED',
                    rejected_at = NOW(),
                    rejection_reason = $1,
                    updated_at = NOW()
                WHERE id = $2 AND organization_id = $3`,
                [reason || 'Rejected by customer', quotationId, organizationId]
            );

            await client.query('COMMIT');
            return await this.getQuotationById({ organizationId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async convertToJob({
        organizationId,
        quotationId,
        userId,
        scheduledAt,
        technicianId,
        internalNotes,
    }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const quoteRes = await client.query(
                `SELECT * FROM quotations WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [quotationId, organizationId]
            );

            if (quoteRes.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = quoteRes.rows[0];

            if (quote.status !== 'ACCEPTED') {
                throw new ValidationError(`Only ACCEPTED quotations can be converted to a job. Current status: ${quote.status}`);
            }

            if (quote.converted_to_job_id) {
                throw new ConflictError('This quotation has already been converted to a job.');
            }

            let serviceId = null;
            let assetId = null;
            let priority = 'MEDIUM';

            if (quote.request_id) {
                const reqRes = await client.query(
                    `SELECT id, service_id, asset_id, priority, custom_fields_data, status
                    FROM service_requests
                    WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                    [quote.request_id, organizationId]
                );
                if (reqRes.rows.length === 0) {
                    throw new NotFoundError('Linked service request not found.');
                }
                const sr = reqRes.rows[0];
                if (sr.status === 'CANCELLED') {
                    throw new ValidationError('Cannot convert quotation because the linked service request is cancelled.');
                }
                if (sr.status === 'CONVERTED') {
                    throw new ConflictError('The linked service request has already been converted to a job.');
                }
                const existingJob = await client.query(
                    `SELECT id FROM jobs WHERE request_id = $1 AND organization_id = $2`,
                    [quote.request_id, organizationId]
                );
                if (existingJob.rows.length > 0) {
                    throw new ConflictError('A job has already been created for this service request.');
                }
                serviceId = sr.service_id;
                assetId = sr.asset_id;
                priority = sr.priority || 'MEDIUM';
            }

            if (!serviceId) {
                const srvRes = await client.query(
                    `SELECT s.id FROM services s
                    JOIN organizations o ON o.business_type_id = s.business_type_id
                    WHERE o.id = $1 AND s.is_active = TRUE
                    ORDER BY s.created_at ASC LIMIT 1`,
                    [organizationId]
                );
                if (srvRes.rows.length > 0) {
                    serviceId = srvRes.rows[0].id;
                } else {
                    const fallbackSrv = await client.query(`SELECT id FROM services WHERE is_active = TRUE LIMIT 1`);
                    serviceId = fallbackSrv.rows[0]?.id;
                }
            }

            if (technicianId) {
                const techRes = await client.query(
                    `SELECT id, name FROM technicians WHERE id = $1 AND organization_id = $2 AND status != 'inactive'`,
                    [technicianId, organizationId]
                );
                if (techRes.rows.length === 0) {
                    throw new ValidationError('Assigned technician does not exist or is inactive.');
                }

                if (scheduledAt) {
                    const conflictRes = await client.query(
                        `SELECT id, job_number, scheduled_at FROM jobs
                        WHERE organization_id = $1 AND technician_id = $2
                            AND status NOT IN ('COMPLETED', 'CANCELLED')
                            AND scheduled_at >= $3::timestamptz - interval '1 hour 59 minutes'
                            AND scheduled_at <= $3::timestamptz + interval '1 hour 59 minutes'
                        LIMIT 1`,
                        [organizationId, technicianId, scheduledAt]
                    );

                    if (conflictRes.rows.length > 0) {
                        const conflictJob = conflictRes.rows[0];
                        throw new ConflictError(
                            `Technician ${techRes.rows[0].name} already has job ${conflictJob.job_number} scheduled near this time (${new Date(conflictJob.scheduled_at).toLocaleTimeString()}).`
                        );
                    }
                }
            }

            const jobNumber = await this.generateJobNumber(client, organizationId);
            let initialStatus = 'NEW';
            if (technicianId && scheduledAt) {
                initialStatus = 'SCHEDULED';
            } else if (technicianId) {
                initialStatus = 'ASSIGNED';
            } else if (scheduledAt) {
                initialStatus = 'SCHEDULED';
            }

            let jobRes;
            try {
                jobRes = await client.query(
                    `INSERT INTO jobs (
                        organization_id, request_id, quotation_id, customer_id, asset_id, service_id,
                        technician_id, job_number, status, priority, title, description,
                        scheduled_at, internal_notes, created_by, created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
                    RETURNING *`,
                    [ organizationId, quote.request_id || null, quote.id, quote.customer_id, assetId || null, serviceId, technicianId || null, jobNumber, initialStatus, priority, quote.title, quote.notes, scheduledAt ? new Date(scheduledAt) : null, internalNotes || null, userId || null ]
                );
            } catch (insertErr) {
                if (insertErr.code === '23505' && (insertErr.constraint === 'uq_jobs_request_id_unique' || (insertErr.detail && insertErr.detail.includes('request_id')))) {
                    throw new ConflictError('A job has already been created for this service request.');
                }
                throw insertErr;
            }

            const job = jobRes.rows[0];
            await client.query(
                `UPDATE quotations
                SET converted_to_job_id = $1, job_id = $1, updated_at = NOW()
                WHERE id = $2 AND organization_id = $3`,
                [job.id, quotationId, organizationId]
            );

            if (quote.request_id) {
                await client.query(
                    `UPDATE service_requests
                    SET status = 'CONVERTED', updated_at = NOW()
                    WHERE id = $1 AND organization_id = $2`,
                    [quote.request_id, organizationId]
                );
            }

            await client.query('COMMIT');
            return job;
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async deleteQuotation({ organizationId, quotationId }) {
        const res = await query(
            `SELECT id, status FROM quotations WHERE id = $1 AND organization_id = $2`,
            [quotationId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Quotation not found.');
        }

        if (res.rows[0].status !== 'DRAFT') {
            throw new ValidationError(`Cannot delete quotation in ${res.rows[0].status} status. Only DRAFT quotations can be deleted.`);
        }

        await query(
            `DELETE FROM quotations WHERE id = $1 AND organization_id = $2`,
            [quotationId, organizationId]
        );

        return { success: true, message: 'Quotation deleted successfully.' };
    }
}

module.exports = new QuotationService();