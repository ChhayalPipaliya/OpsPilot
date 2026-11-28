const { query, getClient } = require('../config/db');
const jobActivityService = require('./jobActivityService');

class InvoiceService {
    async generateNextInvoiceNumber(client, organizationId) {
        const year = new Date().getFullYear();
        const prefix = `INV-${year}-%`;

        const res = await client.query(
            `SELECT invoice_number FROM invoices 
            WHERE organization_id = $1 AND invoice_number LIKE $2
            ORDER BY invoice_number DESC LIMIT 1`,
            [organizationId, prefix]
        );

        let nextSeq = 1;
        if (res.rows.length > 0) {
            const lastNumber = res.rows[0].invoice_number;
            const parts = lastNumber.split('-');
            if (parts.length === 3) {
                const parsed = parseInt(parts[2], 10);
                if (!isNaN(parsed)) {
                    nextSeq = parsed + 1;
                }
            }
        }
        return `INV-${year}-${String(nextSeq).padStart(4, '0')}`;
    }

    generateDraftNumber() {
        const randomSuffix = Math.floor(100000 + Math.random() * 900000);
        return `DRAFT-${randomSuffix}`;
    }

    async generateFromJob({ organizationId, jobId, createdBy = null, userRole = null, technicianId = null }) {
        const jobRes = await query(
            `SELECT j.*, c.name as customer_name, c.email as customer_email, 
                s.name as service_name, s.base_price as service_base_price
            FROM jobs j
            JOIN customers c ON j.customer_id = c.id
            LEFT JOIN services s ON j.service_id = s.id
            WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            const error = new Error('Job not found or access denied');
            error.statusCode = 404;
            throw error;
        }

        const job = jobRes.rows[0];
        if (userRole === 'TECHNICIAN' && (!technicianId || job.technician_id !== technicianId)) {
            const error = new Error('Access denied. You can only generate invoices for jobs assigned to you.');
            error.statusCode = 403;
            throw error;
        }

        const existingInv = await query(
            `SELECT id, invoice_number, status, total_amount, balance_due 
            FROM invoices 
            WHERE organization_id = $1 AND job_id = $2 AND status != 'VOID'`,
            [organizationId, jobId]
        );

        if (existingInv.rows.length > 0) {
            return await this.getInvoiceById({
                organizationId,
                invoiceId: existingInv.rows[0].id,
            });
        }

        const partsRes = await query(
            `SELECT * FROM job_parts_used WHERE organization_id = $1 AND job_id = $2 ORDER BY created_at ASC`,
            [organizationId, jobId]
        );

        const lineItems = [];
        const serviceCost = parseFloat(job.service_base_price) || 0;
        lineItems.push({
            itemType: 'SERVICE',
            description: `${job.service_name || job.title || 'Standard Service'} (Labor & Service)`,
            quantity: 1.0,
            unitPrice: serviceCost,
            totalPrice: serviceCost,
            metadata: { serviceId: job.service_id },
        });

        for (const part of partsRes.rows) {
            const qty = parseFloat(part.quantity) || 1;
            let unitPrice = parseFloat(part.unit_cost) || 0;

            if (part.part_id) {
                const catalogPart = await query(
                    `SELECT selling_price FROM parts WHERE id = $1 AND organization_id = $2 LIMIT 1`,
                    [part.part_id, organizationId]
                );
                if (catalogPart.rows.length > 0 && catalogPart.rows[0].selling_price !== null && catalogPart.rows[0].selling_price !== undefined) {
                    unitPrice = parseFloat(catalogPart.rows[0].selling_price);
                }
            }

            const totalPartCost = Math.round(qty * unitPrice * 100) / 100;

            lineItems.push({
                itemType: 'PART',
                description: part.part_name + (part.part_code ? ` (${part.part_code})` : ''),
                quantity: qty,
                unitPrice,
                totalPrice: totalPartCost,
                metadata: { partId: part.part_id || part.id, partCode: part.part_code },
            });
        }

        const subtotal = lineItems.reduce((sum, item) => sum + item.totalPrice, 0);
        const taxRate = 18.0;
        const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
        const discountAmount = 0.0;
        const totalAmount = Math.round((subtotal + taxAmount - discountAmount) * 100) / 100;
        const balanceDue = totalAmount;
        const draftNumber = this.generateDraftNumber();

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + 7);
            const invInsert = await client.query(
                `INSERT INTO invoices (
                    organization_id, job_id, customer_id, invoice_number, status,
                    subtotal, tax_rate, tax_amount, discount_amount, total_amount, balance_due,
                    currency, due_date, notes, created_by
                ) VALUES ($1, $2, $3, $4, 'DRAFT', $5, $6, $7, $8, $9, $10, 'INR', $11, $12, $13)
                RETURNING *`,
                [organizationId, jobId, job.customer_id, draftNumber, subtotal, taxRate, taxAmount, discountAmount, totalAmount, balanceDue, dueDate, `Generated automatically for Job #${job.job_number}`, createdBy]
            );

            const createdInvoice = invInsert.rows[0];
            for (const item of lineItems) {
                await client.query(
                    `INSERT INTO invoice_items (
                        organization_id, invoice_id, item_type, description, quantity, unit_price, total_price, metadata
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [organizationId, createdInvoice.id, item.itemType, item.description, item.quantity, item.unitPrice, item.totalPrice, JSON.stringify(item.metadata || {})]
                );
            }

            await client.query('COMMIT');
            await jobActivityService.logActivity({
                organizationId,
                jobId,
                actorUserId: createdBy,
                eventType: 'INVOICE_GENERATED',
                metadata: { invoiceId: createdInvoice.id, invoiceNumber: draftNumber, totalAmount },
            });

            return await this.getInvoiceById({ organizationId, invoiceId: createdInvoice.id });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async generateFromQuotation({ organizationId, quotationId, createdBy = null, userRole = null }) {
        if (userRole === 'TECHNICIAN') {
            const error = new Error('Access denied. Technicians cannot generate invoices from quotations.');
            error.statusCode = 403;
            throw error;
        }

        const quoteRes = await query(
            `SELECT q.*, c.name as customer_name, c.email as customer_email
            FROM quotations q
            JOIN customers c ON q.customer_id = c.id
            WHERE q.id = $1 AND q.organization_id = $2`,
            [quotationId, organizationId]
        );

        if (quoteRes.rows.length === 0) {
            const error = new Error('Quotation not found or access denied');
            error.statusCode = 404;
            throw error;
        }

        const quote = quoteRes.rows[0];
        if (quote.status !== 'ACCEPTED') {
            const error = new Error(`Only ACCEPTED quotations can be converted to invoices. Current status: ${quote.status}`);
            error.statusCode = 400;
            throw error;
        }

        const existingInv = await query(
            `SELECT id, invoice_number, status, total_amount, balance_due 
            FROM invoices 
            WHERE organization_id = $1 AND quotation_id = $2 AND status != 'VOID'`,
            [organizationId, quotationId]
        );

        if (existingInv.rows.length > 0) {
            return await this.getInvoiceById({
                organizationId,
                invoiceId: existingInv.rows[0].id,
            });
        }

        const itemsRes = await query(
            `SELECT * FROM quotation_items WHERE organization_id = $1 AND quotation_id = $2 ORDER BY created_at ASC`,
            [organizationId, quotationId]
        );

        if (itemsRes.rows.length === 0) {
            const error = new Error('Quotation has no items to invoice');
            error.statusCode = 400;
            throw error;
        }

        const draftNumber = this.generateDraftNumber();
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + 7);
            const invInsert = await client.query(
                `INSERT INTO invoices (
                    organization_id, job_id, quotation_id, customer_id, invoice_number, status,
                    subtotal, tax_rate, tax_amount, discount_amount, total_amount, balance_due,
                    currency, due_date, notes, created_by
                ) VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6, $7, $8, $9, $10, $11, 'INR', $12, $13, $14)
                RETURNING *`,
                [
                    organizationId,
                    quote.job_id || quote.converted_to_job_id || null,
                    quote.id,
                    quote.customer_id,
                    draftNumber,
                    quote.subtotal,
                    quote.tax_rate,
                    quote.tax_amount,
                    quote.discount_amount,
                    quote.total_amount,
                    quote.total_amount,
                    dueDate,
                    `Generated from Quotation #${quote.quotation_number}`,
                    createdBy,
                ]
            );

            const createdInvoice = invInsert.rows[0];
            for (const it of itemsRes.rows) {
                let invoiceItemType = it.item_type;
                if (invoiceItemType === 'LABOUR') {
                    invoiceItemType = 'CUSTOM_LABOR';
                } else if (!['SERVICE', 'PART', 'CUSTOM_LABOR', 'DISCOUNT'].includes(invoiceItemType)) {
                    invoiceItemType = 'SERVICE';
                }

                await client.query(
                    `INSERT INTO invoice_items (
                        organization_id, invoice_id, item_type, description, quantity, unit_price, total_price, metadata
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [ organizationId, createdInvoice.id, invoiceItemType, it.description, it.quantity, it.unit_price, it.total_price, JSON.stringify(it.metadata || {})]
                );
            }

            await client.query(
                `UPDATE quotations SET converted_to_invoice_id = $1, updated_at = NOW() WHERE id = $2 AND organization_id = $3`,
                [createdInvoice.id, quotationId, organizationId]
            );

            await client.query('COMMIT');
            return await this.getInvoiceById({ organizationId, invoiceId: createdInvoice.id });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async createInvoice({
        organizationId,
        customerId,
        jobId = null,
        items = [],
        taxRate = 18.0,
        discountAmount = 0.0,
        dueDate = null,
        notes = null,
        terms = null,
        createdBy = null,
    }) {
        const custRes = await query(
            `SELECT id, name FROM customers WHERE id = $1 AND organization_id = $2`,
            [customerId, organizationId]
        );
        if (custRes.rows.length === 0) {
            const error = new Error('Customer not found');
            error.statusCode = 404;
            throw error;
        }

        let subtotal = 0;
        const sanitizedItems = items.map((item) => {
            const qty = parseFloat(item.quantity) || 1;
            const price = parseFloat(item.unitPrice) || 0;
            const total = Math.round(qty * price * 100) / 100;
            subtotal += total;
            return {
                itemType: item.itemType || 'CUSTOM_LABOR',
                description: item.description || 'Service item',
                quantity: qty,
                unitPrice: price,
                totalPrice: total,
                metadata: item.metadata || {},
            };
        });

        const parsedTaxRate = parseFloat(taxRate) || 0;
        const parsedDiscount = parseFloat(discountAmount) || 0;
        const taxAmount = Math.round(subtotal * (parsedTaxRate / 100) * 100) / 100;
        const totalAmount = Math.max(0, Math.round((subtotal + taxAmount - parsedDiscount) * 100) / 100);
        const balanceDue = totalAmount;
        const draftNumber = this.generateDraftNumber();

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const invInsert = await client.query(
                `INSERT INTO invoices (
                    organization_id, customer_id, job_id, invoice_number, status,
                    subtotal, tax_rate, tax_amount, discount_amount, total_amount, balance_due,
                    currency, due_date, notes, terms, created_by
                ) VALUES ($1, $2, $3, $4, 'DRAFT', $5, $6, $7, $8, $9, $10, 'INR', $11, $12, $13, $14)
                RETURNING *`,
                [organizationId, customerId, jobId, draftNumber, subtotal, parsedTaxRate, taxAmount, parsedDiscount, totalAmount, balanceDue, dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), notes, terms, createdBy]
            );

            const invoice = invInsert.rows[0];
            for (const item of sanitizedItems) {
                await client.query(
                    `INSERT INTO invoice_items (
                        organization_id, invoice_id, item_type, description, quantity, unit_price, total_price, metadata
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [organizationId, invoice.id, item.itemType, item.description, item.quantity, item.unitPrice, item.totalPrice, JSON.stringify(item.metadata)]
                );
            }

            await client.query('COMMIT');
            return await this.getInvoiceById({ organizationId, invoiceId: invoice.id });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async updateDraft({
        organizationId,
        invoiceId,
        items,
        taxRate,
        discountAmount,
        dueDate,
        notes,
        terms,
    }) {
        const invRes = await query(
            `SELECT * FROM invoices WHERE id = $1 AND organization_id = $2`,
            [invoiceId, organizationId]
        );

        if (invRes.rows.length === 0) {
            const error = new Error('Invoice not found');
            error.statusCode = 404;
            throw error;
        }

        const invoice = invRes.rows[0];
        if (invoice.status !== 'DRAFT') {
            const error = new Error('Only draft invoices can be edited');
            error.statusCode = 400;
            throw error;
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            let subtotal = 0;
            if (items && Array.isArray(items)) {
                await client.query(
                    `DELETE FROM invoice_items WHERE invoice_id = $1 AND organization_id = $2`,
                    [invoiceId, organizationId]
                );

                for (const item of items) {
                    const qty = parseFloat(item.quantity) || 1;
                    const price = parseFloat(item.unitPrice) || 0;
                    const total = Math.round(qty * price * 100) / 100;
                    subtotal += total;

                    await client.query(
                        `INSERT INTO invoice_items (
                            organization_id, invoice_id, item_type, description, quantity, unit_price, total_price, metadata
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                        [ organizationId, invoiceId, item.itemType || 'CUSTOM_LABOR', item.description || 'Item', qty, price, total, JSON.stringify(item.metadata || {})]
                    );
                }
            } else {
                subtotal = parseFloat(invoice.subtotal);
            }

            const parsedTaxRate = taxRate !== undefined ? parseFloat(taxRate) : parseFloat(invoice.tax_rate);
            const parsedDiscount = discountAmount !== undefined ? parseFloat(discountAmount) : parseFloat(invoice.discount_amount);
            const taxAmount = Math.round(subtotal * (parsedTaxRate / 100) * 100) / 100;
            const totalAmount = Math.max(0, Math.round((subtotal + taxAmount - parsedDiscount) * 100) / 100);
            const balanceDue = totalAmount;

            await client.query(
                `UPDATE invoices SET
                    subtotal = $1, tax_rate = $2, tax_amount = $3, discount_amount = $4,
                    total_amount = $5, balance_due = $6, due_date = COALESCE($7, due_date),
                    notes = COALESCE($8, notes), terms = COALESCE($9, terms), updated_at = NOW()
                WHERE id = $10 AND organization_id = $11`,
                [ subtotal, parsedTaxRate, taxAmount, parsedDiscount, totalAmount, balanceDue, dueDate, notes, terms, invoiceId, organizationId]
            );

            await client.query('COMMIT');
            return await this.getInvoiceById({ organizationId, invoiceId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async finalizeInvoice({ organizationId, invoiceId, userId = null }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const invRes = await client.query(
                `SELECT * FROM invoices WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [invoiceId, organizationId]
            );

            if (invRes.rows.length === 0) {
                const error = new Error('Invoice not found');
                error.statusCode = 404;
                throw error;
            }

            const invoice = invRes.rows[0];
            if (invoice.status !== 'DRAFT') {
                const error = new Error(`Invoice already finalized with status ${invoice.status}`);
                error.statusCode = 400;
                throw error;
            }

            const officialNumber = await this.generateNextInvoiceNumber(client, organizationId);
            const updateRes = await client.query(
                `UPDATE invoices SET
                    invoice_number = $1,
                    status = 'PENDING_PAYMENT',
                    finalized_at = NOW(),
                    updated_at = NOW()
                WHERE id = $2 AND organization_id = $3
                RETURNING *`,
                [officialNumber, invoiceId, organizationId]
            );

            await client.query('COMMIT');
            if (invoice.job_id) {
                await jobActivityService.logActivity({
                    organizationId,
                    jobId: invoice.job_id,
                    actorUserId: userId,
                    eventType: 'INVOICE_FINALIZED',
                    metadata: {
                        invoiceId,
                        officialNumber,
                        totalAmount: invoice.total_amount,
                    },
                });
            }

            return await this.getInvoiceById({ organizationId, invoiceId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async getInvoiceById({ organizationId, invoiceId }) {
        const invRes = await query(
            `SELECT i.*, 
                c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.address_line1 as customer_address,
                j.job_number, j.status as job_status, s.name as service_name,
                o.name as organization_name, o.slug as organization_slug
            FROM invoices i
            JOIN customers c ON i.customer_id = c.id
            JOIN organizations o ON i.organization_id = o.id
            LEFT JOIN jobs j ON i.job_id = j.id
            LEFT JOIN services s ON j.service_id = s.id
            WHERE i.id = $1 AND i.organization_id = $2`,
            [invoiceId, organizationId]
        );

        if (invRes.rows.length === 0) {
            const error = new Error('Invoice not found');
            error.statusCode = 404;
            throw error;
        }

        const invoice = invRes.rows[0];
        const itemsRes = await query(
            `SELECT * FROM invoice_items WHERE invoice_id = $1 AND organization_id = $2 ORDER BY created_at ASC`,
            [invoiceId, organizationId]
        );

        const paymentsRes = await query(
            `SELECT * FROM payments WHERE invoice_id = $1 AND organization_id = $2 ORDER BY created_at DESC`,
            [invoiceId, organizationId]
        );

        return {
            ...invoice,
            items: itemsRes.rows,
            payments: paymentsRes.rows,
        };
    }

    async listInvoices({
        organizationId,
        status = null,
        customerId = null,
        jobId = null,
        search = '',
        page = 1,
        limit = 20,
    }) {
        const offset = (Math.max(1, page) - 1) * limit;
        const params = [organizationId];
        let whereClause = `WHERE i.organization_id = $1`;

        if (status) {
            params.push(status);
            whereClause += ` AND i.status = $${params.length}`;
        }

        if (customerId) {
            params.push(customerId);
            whereClause += ` AND i.customer_id = $${params.length}`;
        }

        if (jobId) {
            params.push(jobId);
            whereClause += ` AND i.job_id = $${params.length}`;
        }

        if (search && search.trim().length > 0) {
            params.push(`%${search.trim()}%`);
            whereClause += ` AND (i.invoice_number ILIKE $${params.length} OR c.name ILIKE $${params.length} OR c.phone ILIKE $${params.length})`;
        }

        const countRes = await query(
            `SELECT COUNT(*) as total FROM invoices i JOIN customers c ON i.customer_id = c.id ${whereClause}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10) || 0;

        params.push(limit);
        params.push(offset);
        const dataRes = await query(
            `SELECT i.*, c.name as customer_name, c.phone as customer_phone, j.job_number,
                (SELECT COUNT(*) FROM invoice_items ii WHERE ii.invoice_id = i.id) as item_count
            FROM invoices i
            JOIN customers c ON i.customer_id = c.id
            LEFT JOIN jobs j ON i.job_id = j.id
            ${whereClause}
            ORDER BY i.created_at DESC
            LIMIT $${params.length - 1} OFFSET $${params.length}`,
            params
        );

        return {
            data: dataRes.rows,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / limit) || 1,
            },
        };
    }

    async voidInvoice({ organizationId, invoiceId, reason = null }) {
        const inv = await this.getInvoiceById({ organizationId, invoiceId });
        if (inv.status === 'PAID') {
            const error = new Error('Cannot void an already paid invoice');
            error.statusCode = 400;
            throw error;
        }

        const res = await query(
            `UPDATE invoices SET status = 'VOID', notes = COALESCE(notes, '') || ' [VOID: ' || $1 || ']', updated_at = NOW()
            WHERE id = $2 AND organization_id = $3
            RETURNING *`,
            [reason || 'Voided by dispatcher', invoiceId, organizationId]
        );
        return res.rows[0];
    }
}

module.exports = new InvoiceService();