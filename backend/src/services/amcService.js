const db = require('../db');
const eventBus = require('./eventBus');

class AmcService {
    async createAmc(organizationId, data) {
        const { customerId, assetId, serviceId, contractNumber, startDate, endDate, visitsIncluded = 4, amount = 0.0, terms } = data;

        if (!customerId || !assetId || !startDate || !endDate) {
            const err = new Error('Customer ID, Asset ID, start date, and end date are required for AMC contract.');
            err.status = 400;
            throw err;
        }

        const planLimitService = require('./planLimitService');
        await planLimitService.enforceLimit(organizationId, 'max_active_amc');

        const custCheck = await db.query(
            `SELECT id, name FROM customers WHERE id = $1 AND organization_id = $2`,
            [customerId, organizationId]
        );
        if (custCheck.rows.length === 0) {
            const err = new Error('Customer not found in your organization.');
            err.status = 404;
            throw err;
        }

        const assetCheck = await db.query(
            `SELECT id, name FROM assets WHERE id = $1 AND organization_id = $2`,
            [assetId, organizationId]
        );
        if (assetCheck.rows.length === 0) {
            const err = new Error('Asset not found in your organization.');
            err.status = 404;
            throw err;
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (end <= start) {
            const err = new Error('Contract end date must be after start date.');
            err.status = 400;
            throw err;
        }

        const cNumber = contractNumber || `AMC-${Date.now().toString().slice(-6)}`;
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
            INSERT INTO amc_contracts (
                organization_id, customer_id, asset_id, service_id,
                contract_number, start_date, end_date, visits_included,
                visits_used, amount, status, terms
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, $10, $11)
            RETURNING *
        `;

        const res = await db.query(query, [
            organizationId,
            customerId,
            assetId,
            serviceId || null,
            cNumber,
            startDate,
            endDate,
            parseInt(visitsIncluded, 10) || 4,
            parseFloat(amount) || 0.0,
            status,
            terms || null,
        ]);

        const amc = res.rows[0];
        return amc;
    }

    async listAmcs(organizationId, filters = {}) {
        const { customerId, assetId, status, page = 1, limit = 20 } = filters;
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

        const conditions = ['ac.organization_id = $1'];
        const params = [organizationId];

        if (customerId) {
            params.push(customerId);
            conditions.push(`ac.customer_id = $${params.length}`);
        }

        if (assetId) {
            params.push(assetId);
            conditions.push(`ac.asset_id = $${params.length}`);
        }

        if (status) {
            params.push(status);
            conditions.push(`ac.status = $${params.length}`);
        }

        const whereClause = conditions.join(' AND ');
        const countQuery = `SELECT COUNT(*) FROM amc_contracts ac WHERE ${whereClause}`;
        const countRes = await db.query(countQuery, params);
        const total = parseInt(countRes.rows[0].count, 10);

        params.push(parseInt(limit, 10), offset);
        const dataQuery = `
            SELECT 
                ac.*,
                (ac.visits_included - ac.visits_used) as visits_remaining,
                a.name as asset_name,
                a.serial_number as asset_serial,
                c.name as customer_name,
                c.phone as customer_phone,
                c.email as customer_email
            FROM amc_contracts ac
            JOIN assets a ON ac.asset_id = a.id
            JOIN customers c ON ac.customer_id = c.id
            WHERE ${whereClause}
            ORDER BY ac.end_date ASC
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

    async getAmcById(organizationId, amcId) {
        const query = `
            SELECT 
                ac.*,
                (ac.visits_included - ac.visits_used) as visits_remaining,
                a.name as asset_name,
                a.serial_number as asset_serial,
                c.name as customer_name,
                c.phone as customer_phone,
                c.email as customer_email
            FROM amc_contracts ac
            JOIN assets a ON ac.asset_id = a.id
            JOIN customers c ON ac.customer_id = c.id
            WHERE ac.id = $1 AND ac.organization_id = $2
        `;
        const res = await db.query(query, [amcId, organizationId]);
        if (res.rows.length === 0) {
            const err = new Error('AMC contract not found in your organization.');
            err.status = 404;
            throw err;
        }
        return res.rows[0];
    }

    async updateAmc(organizationId, amcId, updates) {
        await this.getAmcById(organizationId, amcId);
        const { status, terms, endDate, visitsIncluded, amount } = updates;

        const fields = [];
        const params = [amcId, organizationId];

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
        if (visitsIncluded !== undefined) {
            params.push(visitsIncluded);
            fields.push(`visits_included = $${params.length}`);
        }
        if (amount !== undefined) {
            params.push(amount);
            fields.push(`amount = $${params.length}`);
        }

        fields.push(`updated_at = CURRENT_TIMESTAMP`);

        const query = `
            UPDATE amc_contracts
            SET ${fields.join(', ')}
            WHERE id = $1 AND organization_id = $2
            RETURNING *, (visits_included - visits_used) as visits_remaining
        `;

        const res = await db.query(query, params);
        return res.rows[0];
    }

    async consumeAmcVisit(organizationId, assetId, jobId) {
        if (!assetId || !organizationId) return null;

        const query = `
            SELECT * FROM amc_contracts
            WHERE organization_id = $1 AND asset_id = $2
                AND status IN ('ACTIVE', 'EXPIRING')
                AND end_date >= CURRENT_DATE
            ORDER BY end_date ASC
            LIMIT 1
        `;
        const res = await db.query(query, [organizationId, assetId]);
        if (res.rows.length === 0) return null;

        const amc = res.rows[0];
        if (amc.visits_used >= amc.visits_included) {
            return {
                amcId: amc.id,
                contractNumber: amc.contract_number,
                exhausted: true,
                visitsRemaining: 0,
            };
        }

        const updateRes = await db.query(
            `UPDATE amc_contracts
            SET visits_used = visits_used + 1,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            RETURNING *, (visits_included - visits_used) as visits_remaining`,
            [amc.id]
        );

        const updated = updateRes.rows[0];
        return {
            amcId: updated.id,
            contractNumber: updated.contract_number,
            exhausted: updated.visits_remaining <= 0,
            visitsUsed: updated.visits_used,
            visitsRemaining: updated.visits_remaining,
        };
    }

    async checkExpiringAmcs() {
        const daysIntervals = [30, 14, 7, 1];

        for (const days of daysIntervals) {
            const query = `
                SELECT 
                    ac.*,
                    (ac.visits_included - ac.visits_used) as visits_remaining,
                    a.name as asset_name,
                    c.name as customer_name,
                    c.phone as customer_phone,
                    c.email as customer_email,
                    o.name as business_name
                FROM amc_contracts ac
                JOIN assets a ON ac.asset_id = a.id
                JOIN customers c ON ac.customer_id = c.id
                JOIN organizations o ON ac.organization_id = o.id
                WHERE ac.status IN ('ACTIVE', 'EXPIRING')
                    AND ac.end_date = CURRENT_DATE + ($1 || ' days')::interval
            `;

            const res = await db.query(query, [days]);
            for (const amc of res.rows) {
                eventBus.emitEvent('AMC_DUE', {
                    organizationId: amc.organization_id,
                    entityType: 'AMC',
                    entityId: amc.id,
                    customerId: amc.customer_id,
                    metadata: {
                        daysBeforeExpiry: days,
                        contractNumber: amc.contract_number,
                        expiryDate: amc.end_date,
                        visitsRemaining: amc.visits_remaining,
                    },
                    context: {
                        customer: {
                            name: amc.customer_name || 'Valued Customer',
                            phone: amc.customer_phone,
                            email: amc.customer_email,
                        },
                        asset: {
                            name: amc.asset_name,
                        },
                        amc: {
                            expiry_date: new Date(amc.end_date).toLocaleDateString('en-IN'),
                            visits_remaining: amc.visits_remaining,
                        },
                        business: {
                            name: amc.business_name,
                        },
                    },
                });
            }
        }
    }
}

module.exports = new AmcService();