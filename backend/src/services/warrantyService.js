const db = require('../db');
const eventBus = require('./eventBus');


class WarrantyService {
    async createWarranty(organizationId, data) {
        const { assetId, jobId, serviceId, warrantyType = 'STANDARD', startDate, endDate, terms } = data;

        if (!assetId || !startDate || !endDate) {
            const err = new Error('Asset ID, start date, and end date are required for warranty registration.');
            err.status = 400;
            throw err;
        }

        const assetCheck = await db.query(
            `SELECT id, name, customer_id FROM assets WHERE id = $1 AND organization_id = $2`,
            [assetId, organizationId]
        );
        if (assetCheck.rows.length === 0) {
            const err = new Error('Asset not found or does not belong to your organization.');
            err.status = 404;
            throw err;
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (end <= start) {
            const err = new Error('Warranty end date must be after start date.');
            err.status = 400;
            throw err;
        }

        const planLimitService = require('./planLimitService');
        await planLimitService.enforceLimit(organizationId, 'max_active_warranties');

        const now = new Date();
        let status = 'ACTIVE';
        if (end < now) {
            status = 'EXPIRED';
        } else {
            const daysUntilEnd = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
            if (daysUntilEnd <= 30) {
                status = 'EXPIRING';
            }
        }

        const query = `
            INSERT INTO warranties (
                organization_id, asset_id, job_id, service_id,
                warranty_type, start_date, end_date, terms, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `;

        const res = await db.query(query, [
            organizationId,
            assetId,
            jobId || null,
            serviceId || null,
            warrantyType,
            startDate,
            endDate,
            terms || null,
            status,
        ]);

        const warranty = res.rows[0];
        return warranty;
    }

    async listWarranties(organizationId, filters = {}) {
        const { assetId, status, page = 1, limit = 20 } = filters;
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

        const conditions = ['w.organization_id = $1'];
        const params = [organizationId];

        if (assetId) {
            params.push(assetId);
            conditions.push(`w.asset_id = $${params.length}`);
        }

        if (status) {
            params.push(status);
            conditions.push(`w.status = $${params.length}`);
        }

        const whereClause = conditions.join(' AND ');
        const countQuery = `SELECT COUNT(*) FROM warranties w WHERE ${whereClause}`;
        const countRes = await db.query(countQuery, params);
        const total = parseInt(countRes.rows[0].count, 10);

        params.push(parseInt(limit, 10), offset);
        const dataQuery = `
            SELECT 
                w.*,
                a.name as asset_name,
                a.serial_number as asset_serial,
                c.id as customer_id,
                c.name as customer_name,
                c.phone as customer_phone,
                c.email as customer_email
            FROM warranties w
            JOIN assets a ON w.asset_id = a.id
            LEFT JOIN customers c ON a.customer_id = c.id
            WHERE ${whereClause}
            ORDER BY w.end_date ASC
            LIMIT $${params.length - 1} OFFSET $${params.length}
        `;

        const dataRes = await db.query(dataQuery, params);

        return {
            items: dataRes.rows,
            pagination: {
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                total,
                pages: Math.ceil(total / parseInt(limit, 10)),
            },
        };
    }

    async getWarrantyById(organizationId, warrantyId) {
        const query = `
            SELECT 
                w.*,
                a.name as asset_name,
                a.serial_number as asset_serial,
                c.id as customer_id,
                c.name as customer_name,
                c.phone as customer_phone,
                c.email as customer_email
            FROM warranties w
            JOIN assets a ON w.asset_id = a.id
            LEFT JOIN customers c ON a.customer_id = c.id
            WHERE w.id = $1 AND w.organization_id = $2
        `;
        const res = await db.query(query, [warrantyId, organizationId]);
        if (res.rows.length === 0) {
            const err = new Error('Warranty not found or does not belong to your organization.');
            err.status = 404;
            throw err;
        }
        return res.rows[0];
    }

    async updateWarranty(organizationId, warrantyId, updates) {
        const existing = await this.getWarrantyById(organizationId, warrantyId);
        const { status, terms, endDate, warrantyType } = updates;

        const fields = [];
        const params = [warrantyId, organizationId];

        if (status) {
            params.push(status);
            fields.push(`status = $${params.length}`);
        }
        if (terms !== undefined) {
            params.push(terms);
            fields.push(`terms = $${params.length}`);
        }
        if (endDate) {
            params.push(endDate);
            fields.push(`end_date = $${params.length}`);
        }
        if (warrantyType) {
            params.push(warrantyType);
            fields.push(`warranty_type = $${params.length}`);
        }

        fields.push(`updated_at = CURRENT_TIMESTAMP`);

        const query = `
            UPDATE warranties
            SET ${fields.join(', ')}
            WHERE id = $1 AND organization_id = $2
            RETURNING *
        `;

        const res = await db.query(query, params);
        return res.rows[0];
    }

    async checkExpiringWarranties() {
        logger.info('[WarrantyService] Checking expiring warranties...');
        const daysIntervals = [30, 14, 7, 1];

        for (const days of daysIntervals) {
            const query = `
                SELECT 
                    w.*,
                    a.name as asset_name,
                    c.id as customer_id,
                    c.name as customer_name,
                    c.phone as customer_phone,
                    c.email as customer_email,
                    o.name as business_name
                FROM warranties w
                JOIN assets a ON w.asset_id = a.id
                LEFT JOIN customers c ON a.customer_id = c.id
                JOIN organizations o ON w.organization_id = o.id
                WHERE w.status IN ('ACTIVE', 'EXPIRING')
                AND w.end_date = CURRENT_DATE + ($1 || ' days')::interval
            `;

            const res = await db.query(query, [days]);
            for (const w of res.rows) {
                eventBus.emitEvent('WARRANTY_EXPIRING', {
                    organizationId: w.organization_id,
                    entityType: 'WARRANTY',
                    entityId: w.id,
                    customerId: w.customer_id,
                    metadata: {
                        daysBeforeExpiry: days,
                        expiryDate: w.end_date,
                        assetName: w.asset_name,
                    },
                    context: {
                        customer: {
                            name: w.customer_name || 'Valued Customer',
                            phone: w.customer_phone,
                            email: w.customer_email,
                        },
                        asset: {
                            name: w.asset_name,
                        },
                        warranty: {
                            expiry_date: new Date(w.end_date).toLocaleDateString('en-IN'),
                        },
                        business: {
                            name: w.business_name,
                        },
                    },
                });
            }
        }
    }
}

module.exports = new WarrantyService();