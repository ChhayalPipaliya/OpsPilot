const { query, getClient } = require('../config/db');
const { ValidationError, NotFoundError, ConflictError } = require('../utils/errors');
const logger = require('../utils/logger');
const { getIo } = require('../utils/socket');

class PartService {
    async listParts({ organizationId, search, category, isActive, page = 1, limit = 20 }) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = ['p.organization_id = $1'];
        const params = [organizationId];

        if (isActive !== undefined && isActive !== null && isActive !== '') {
            const activeBool = String(isActive) === 'true';
            params.push(activeBool);
            conditions.push(`p.is_active = $${params.length}`);
        }

        if (category && typeof category === 'string' && category.trim()) {
            params.push(category.trim());
            conditions.push(`LOWER(p.category) = LOWER($${params.length})`);
        }

        if (search && typeof search === 'string' && search.trim()) {
            params.push(`%${search.trim()}%`);
            const pIdx = params.length;
            conditions.push(`(p.name ILIKE $${pIdx} OR p.part_code ILIKE $${pIdx} OR p.description ILIKE $${pIdx})`);
        }

        const whereSql = conditions.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM parts p WHERE ${whereSql}`,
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
                p.id,
                p.organization_id,
                p.part_code,
                p.name,
                p.category,
                p.description,
                p.purchase_price::numeric(12,2) as purchase_price,
                p.selling_price::numeric(12,2) as selling_price,
                p.unit,
                p.current_stock::numeric(10,2) as current_stock,
                p.low_stock_threshold::numeric(10,2) as low_stock_threshold,
                p.is_active,
                p.low_stock_alerted,
                (p.current_stock <= p.low_stock_threshold) as is_low_stock,
                p.created_at,
                p.updated_at
            FROM parts p
            WHERE ${whereSql}
            ORDER BY p.name ASC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
            params
        );

        return {
            items: dataRes.rows.map(this.formatPart),
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages,
            },
        };
    }

    async getPartById({ organizationId, partId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const res = await query(
            `SELECT 
                p.id,
                p.organization_id,
                p.part_code,
                p.name,
                p.category,
                p.description,
                p.purchase_price::numeric(12,2) as purchase_price,
                p.selling_price::numeric(12,2) as selling_price,
                p.unit,
                p.current_stock::numeric(10,2) as current_stock,
                p.low_stock_threshold::numeric(10,2) as low_stock_threshold,
                p.is_active,
                p.low_stock_alerted,
                (p.current_stock <= p.low_stock_threshold) as is_low_stock,
                p.created_at,
                p.updated_at
            FROM parts p
            WHERE p.id = $1 AND p.organization_id = $2
            LIMIT 1`,
            [partId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Part not found in inventory catalog.');
        }

        return this.formatPart(res.rows[0]);
    }

    async getLowStockParts({ organizationId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const res = await query(
            `SELECT 
                p.id,
                p.organization_id,
                p.part_code,
                p.name,
                p.category,
                p.description,
                p.purchase_price::numeric(12,2) as purchase_price,
                p.selling_price::numeric(12,2) as selling_price,
                p.unit,
                p.current_stock::numeric(10,2) as current_stock,
                p.low_stock_threshold::numeric(10,2) as low_stock_threshold,
                p.is_active,
                true as is_low_stock,
                p.created_at,
                p.updated_at
            FROM parts p
            WHERE p.organization_id = $1 
              AND p.current_stock <= p.low_stock_threshold
              AND p.is_active = true
            ORDER BY (p.current_stock - p.low_stock_threshold) ASC, p.name ASC`,
            [organizationId]
        );

        return res.rows.map(this.formatPart);
    }

    async createPart({
        organizationId,
        partCode,
        name,
        category,
        description,
        purchasePrice = 0,
        sellingPrice = 0,
        unit = 'PCS',
        currentStock = 0,
        initialStock = 0,
        lowStockThreshold = 5,
        userId,
    }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partCode || !partCode.trim()) throw new ValidationError('Part code is required.');
        if (!name || !name.trim()) throw new ValidationError('Part name is required.');

        const normCode = partCode.trim().toUpperCase();
        const normName = name.trim();
        const purPrice = Math.max(0, parseFloat(purchasePrice) || 0);
        const selPrice = Math.max(0, parseFloat(sellingPrice) || 0);
        const startingStock = Math.max(0, parseFloat(initialStock || currentStock) || 0);
        const threshold = Math.max(0, parseFloat(lowStockThreshold) || 5);

        const dupRes = await query(
            `SELECT id FROM parts WHERE organization_id = $1 AND UPPER(part_code) = $2 LIMIT 1`,
            [organizationId, normCode]
        );
        if (dupRes.rows.length > 0) {
            throw new ConflictError(`Part with code "${normCode}" already exists in this catalog.`);
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const partRes = await client.query(
                `INSERT INTO parts (
                    organization_id, part_code, name, category, description,
                    purchase_price, selling_price, unit, current_stock,
                    low_stock_threshold, low_stock_alerted, is_active, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, true, NOW(), NOW())
                RETURNING *`,
                [
                    organizationId,
                    normCode,
                    normName,
                    category ? category.trim() : null,
                    description ? description.trim() : null,
                    purPrice,
                    selPrice,
                    (unit || 'PCS').trim().toUpperCase(),
                    startingStock,
                    threshold,
                ]
            );

            const createdPart = partRes.rows[0];

            if (startingStock > 0) {
                await client.query(
                    `INSERT INTO stock_movements (
                        organization_id, part_id, movement_type, quantity,
                        reference_type, notes, created_by, created_at
                    ) VALUES ($1, $2, 'IN', $3, 'RESTOCK', $4, $5, NOW())`,
                    [
                        organizationId,
                        createdPart.id,
                        startingStock,
                        'Initial stock entry upon creation',
                        userId || null,
                    ]
                );
            }

            await client.query('COMMIT');
            await this.checkAndNotifyLowStock({ organizationId, part: createdPart });

            return this.formatPart(createdPart);
        } catch (err) {
            await client.query('ROLLBACK');
            if (err.code === '23505') {
                throw new ConflictError(`Part code "${normCode}" is already in use.`);
            }
            throw err;
        } finally {
            client.release();
        }
    }

    async updatePart({
        organizationId,
        partId,
        name,
        category,
        description,
        purchasePrice,
        sellingPrice,
        unit,
        lowStockThreshold,
        isActive,
    }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const existing = await query(
            `SELECT * FROM parts WHERE id = $1 AND organization_id = $2 LIMIT 1`,
            [partId, organizationId]
        );
        if (existing.rows.length === 0) {
            throw new NotFoundError('Part not found.');
        }

        const updates = [];
        const params = [partId, organizationId];

        if (name !== undefined) {
            if (!name.trim()) throw new ValidationError('Part name cannot be empty.');
            params.push(name.trim());
            updates.push(`name = $${params.length}`);
        }

        if (category !== undefined) {
            params.push(category ? category.trim() : null);
            updates.push(`category = $${params.length}`);
        }

        if (description !== undefined) {
            params.push(description ? description.trim() : null);
            updates.push(`description = $${params.length}`);
        }

        if (purchasePrice !== undefined) {
            params.push(Math.max(0, parseFloat(purchasePrice) || 0));
            updates.push(`purchase_price = $${params.length}`);
        }

        if (sellingPrice !== undefined) {
            params.push(Math.max(0, parseFloat(sellingPrice) || 0));
            updates.push(`selling_price = $${params.length}`);
        }

        if (unit !== undefined) {
            params.push((unit || 'PCS').trim().toUpperCase());
            updates.push(`unit = $${params.length}`);
        }

        if (lowStockThreshold !== undefined) {
            const thresh = Math.max(0, parseFloat(lowStockThreshold) || 0);
            params.push(thresh);
            updates.push(`low_stock_threshold = $${params.length}`);
        }

        if (isActive !== undefined) {
            params.push(!!isActive);
            updates.push(`is_active = $${params.length}`);
        }

        updates.push('updated_at = NOW()');
        const updateRes = await query(
            `UPDATE parts SET ${updates.join(', ')}
            WHERE id = $1 AND organization_id = $2
            RETURNING *`,
            params
        );

        const updatedPart = updateRes.rows[0];
        await this.checkAndNotifyLowStock({ organizationId, part: updatedPart });

        return this.formatPart(updatedPart);
    }

    async deletePart({ organizationId, partId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const res = await query(
            `UPDATE parts SET is_active = false, updated_at = NOW()
            WHERE id = $1 AND organization_id = $2
            RETURNING id, part_code, name, is_active`,
            [partId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Part not found.');
        }

        return { id: res.rows[0].id, success: true, message: 'Part deactivated successfully.' };
    }

    async restockPart({ organizationId, partId, quantity, notes, userId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const qty = parseFloat(quantity);
        if (isNaN(qty) || qty <= 0) {
            throw new ValidationError('Restock quantity must be a positive number.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const partRes = await client.query(
                `SELECT id, name, part_code, current_stock, low_stock_threshold, low_stock_alerted
                 FROM parts WHERE id = $1 AND organization_id = $2 AND is_active = true FOR UPDATE`,
                [partId, organizationId]
            );

            if (partRes.rows.length === 0) {
                throw new NotFoundError('Active part not found.');
            }

            const current = partRes.rows[0];
            const newStock = parseFloat(current.current_stock) + qty;
            const wasLow = parseFloat(current.current_stock) <= parseFloat(current.low_stock_threshold);
            const isNowAbove = newStock > parseFloat(current.low_stock_threshold);
            const resetAlerted = isNowAbove ? false : current.low_stock_alerted;

            const updateRes = await client.query(
                `UPDATE parts 
                 SET current_stock = current_stock + $1,
                     low_stock_alerted = $2,
                     updated_at = NOW()
                 WHERE id = $3 AND organization_id = $4
                 RETURNING *`,
                [qty, resetAlerted, partId, organizationId]
            );

            const movRes = await client.query(
                `INSERT INTO stock_movements (
                    organization_id, part_id, movement_type, quantity,
                    reference_type, notes, created_by, created_at
                ) VALUES ($1, $2, 'IN', $3, 'RESTOCK', $4, $5, NOW())
                RETURNING *`,
                [organizationId, partId, qty, notes || 'Manual restock', userId || null]
            );

            await client.query('COMMIT');

            return {
                part: this.formatPart(updateRes.rows[0]),
                movement: movRes.rows[0],
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async adjustStock({ organizationId, partId, quantity, newStock, reason, notes, userId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const adjustReason = (reason || notes || '').trim();
        if (!adjustReason) {
            throw new ValidationError('Adjustment reason is mandatory.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const partRes = await client.query(
                `SELECT id, name, current_stock, low_stock_threshold, low_stock_alerted
                 FROM parts WHERE id = $1 AND organization_id = $2 AND is_active = true FOR UPDATE`,
                [partId, organizationId]
            );

            if (partRes.rows.length === 0) {
                throw new NotFoundError('Active part not found.');
            }

            const current = partRes.rows[0];
            const curStock = parseFloat(current.current_stock);
            let targetStock;
            let movementQty;

            if (newStock !== undefined && newStock !== null && newStock !== '') {
                targetStock = parseFloat(newStock);
                if (isNaN(targetStock) || targetStock < 0) {
                    throw new ValidationError('New stock level cannot be negative.');
                }
                movementQty = Math.abs(targetStock - curStock);
            } else if (quantity !== undefined && quantity !== null && quantity !== '') {
                const delta = parseFloat(quantity);
                if (isNaN(delta)) throw new ValidationError('Adjustment quantity must be a valid number.');
                targetStock = curStock + delta;
                if (targetStock < 0) {
                    throw new ValidationError('Stock adjustment would result in negative inventory balance.');
                }
                movementQty = Math.abs(delta);
            } else {
                throw new ValidationError('Either target newStock or adjustment quantity must be provided.');
            }

            const isAboveThreshold = targetStock > parseFloat(current.low_stock_threshold);
            const resetAlerted = isAboveThreshold ? false : current.low_stock_alerted;

            const updateRes = await client.query(
                `UPDATE parts 
                 SET current_stock = $1,
                     low_stock_alerted = $2,
                     updated_at = NOW()
                 WHERE id = $3 AND organization_id = $4
                 RETURNING *`,
                [targetStock, resetAlerted, partId, organizationId]
            );

            const movRes = await client.query(
                `INSERT INTO stock_movements (
                    organization_id, part_id, movement_type, quantity,
                    reference_type, notes, created_by, created_at
                ) VALUES ($1, $2, 'ADJUST', $3, 'ADJUST', $4, $5, NOW())
                RETURNING *`,
                [organizationId, partId, movementQty, adjustReason, userId || null]
            );

            await client.query('COMMIT');

            const updatedPart = updateRes.rows[0];
            await this.checkAndNotifyLowStock({ organizationId, part: updatedPart });

            return {
                part: this.formatPart(updatedPart),
                movement: movRes.rows[0],
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async getPartMovements({ organizationId, partId, page = 1, limit = 50 }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!partId) throw new ValidationError('Part ID is required.');

        const part = await query(
            `SELECT id, name, part_code, current_stock FROM parts WHERE id = $1 AND organization_id = $2`,
            [partId, organizationId]
        );
        if (part.rows.length === 0) {
            throw new NotFoundError('Part not found.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
        const offset = (pageNum - 1) * limitNum;

        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM stock_movements WHERE organization_id = $1 AND part_id = $2`,
            [organizationId, partId]
        );
        const total = countRes.rows[0]?.total || 0;

        const { rows } = await query(
            `SELECT 
                sm.id,
                sm.part_id,
                sm.movement_type,
                sm.quantity::numeric(10,2) as quantity,
                sm.reference_type,
                sm.reference_id,
                sm.job_id,
                j.job_number,
                sm.notes,
                sm.created_at,
                u.full_name as created_by_name,
                u.email as created_by_email
            FROM stock_movements sm
            LEFT JOIN jobs j ON j.id = sm.job_id
            LEFT JOIN users u ON u.id = sm.created_by
            WHERE sm.organization_id = $1 AND sm.part_id = $2
            ORDER BY sm.created_at DESC
            LIMIT $3 OFFSET $4`,
            [organizationId, partId, limitNum, offset]
        );

        return {
            part: part.rows[0],
            movements: rows.map((r) => ({
                id: r.id,
                partId: r.part_id,
                movementType: r.movement_type,
                quantity: parseFloat(r.quantity),
                referenceType: r.reference_type,
                referenceId: r.reference_id,
                jobId: r.job_id,
                jobNumber: r.job_number || null,
                notes: r.notes,
                createdAt: r.created_at,
                createdByName: r.created_by_name || null,
            })),
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1,
            },
        };
    }

    async getPartsConsumptionReport({ organizationId, from, to, format }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const conditions = [
            'sm.organization_id = $1',
            "sm.movement_type = 'OUT'",
        ];
        const params = [organizationId];

        if (from) {
            params.push(new Date(from).toISOString());
            conditions.push(`sm.created_at >= $${params.length}`);
        }

        if (to) {
            const toDate = new Date(to);
            toDate.setHours(23, 59, 59, 999);
            params.push(toDate.toISOString());
            conditions.push(`sm.created_at <= $${params.length}`);
        }

        const whereSql = conditions.join(' AND ');

        const { rows } = await query(
            `SELECT 
                p.id as part_id,
                p.part_code,
                p.name as part_name,
                p.category,
                p.unit,
                COALESCE(p.purchase_price, 0)::numeric(12,2) as purchase_price,
                COALESCE(p.selling_price, 0)::numeric(12,2) as selling_price,
                p.current_stock::numeric(10,2) as current_stock,
                SUM(sm.quantity)::numeric(10,2) as total_quantity_out,
                COUNT(sm.id)::int as usage_count,
                ROUND(SUM(sm.quantity * COALESCE(p.selling_price, 0)), 2)::numeric(12,2) as total_selling_value,
                ROUND(SUM(sm.quantity * COALESCE(p.purchase_price, 0)), 2)::numeric(12,2) as total_cost_value
            FROM stock_movements sm
            JOIN parts p ON p.id = sm.part_id
            WHERE ${whereSql}
            GROUP BY p.id, p.part_code, p.name, p.category, p.unit, p.purchase_price, p.selling_price, p.current_stock
            ORDER BY total_quantity_out DESC`,
            params
        );

        const items = rows.map((r) => ({
            partId: r.part_id,
            partCode: r.part_code,
            partName: r.part_name,
            category: r.category || 'General',
            unit: r.unit || 'PCS',
            currentStock: parseFloat(r.current_stock),
            purchasePrice: parseFloat(r.purchase_price),
            sellingPrice: parseFloat(r.selling_price),
            totalQuantityOut: parseFloat(r.total_quantity_out),
            usageCount: r.usage_count,
            totalCostValue: parseFloat(r.total_cost_value),
            totalSellingValue: parseFloat(r.total_selling_value),
        }));

        const totals = {
            totalItems: items.length,
            totalQuantityOut: items.reduce((acc, i) => acc + i.totalQuantityOut, 0),
            totalCostValue: items.reduce((acc, i) => acc + i.totalCostValue, 0),
            totalSellingValue: items.reduce((acc, i) => acc + i.totalSellingValue, 0),
        };

        if (format === 'csv') {
            const csvRows = [
                ['Part Code', 'Part Name', 'Category', 'Unit', 'Units Consumed', 'Unit Cost (INR)', 'Unit Selling Price (INR)', 'Total Cost (INR)', 'Total Revenue (INR)', 'Remaining Stock'],
                ...items.map((i) => [
                    `"${i.partCode}"`,
                    `"${i.partName.replace(/"/g, '""')}"`,
                    `"${i.category}"`,
                    `"${i.unit}"`,
                    i.totalQuantityOut,
                    i.purchasePrice.toFixed(2),
                    i.sellingPrice.toFixed(2),
                    i.totalCostValue.toFixed(2),
                    i.totalSellingValue.toFixed(2),
                    i.currentStock,
                ]),
                [],
                ['TOTALS', '', '', '', totals.totalQuantityOut, '', '', totals.totalCostValue.toFixed(2), totals.totalSellingValue.toFixed(2), ''],
            ];
            return {
                isCsv: true,
                csv: csvRows.map((r) => r.join(',')).join('\n'),
            };
        }

        return {
            items,
            totals,
            dateRange: {
                from: from || null,
                to: to || null,
            },
        };
    }

    async checkAndNotifyLowStock({ organizationId, part }) {
        if (!part || !organizationId) return;

        const currentStock = parseFloat(part.current_stock);
        const threshold = parseFloat(part.low_stock_threshold);

        if (currentStock <= threshold) {
            if (!part.low_stock_alerted) {
                await query(
                    `UPDATE parts SET low_stock_alerted = true WHERE id = $1`,
                    [part.id]
                );

                const adminUsers = await query(
                    `SELECT id, email, full_name FROM users WHERE organization_id = $1 AND role IN ('OWNER', 'ADMIN') AND status = 'ACTIVE'`,
                    [organizationId]
                );

                const title = 'Low Stock Alert';
                const message = `Part ${part.name} is low on stock (${currentStock} left)`;

                for (const admin of adminUsers.rows) {
                    await query(
                        `INSERT INTO in_app_notifications (
                            organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                        ) VALUES ($1, $2, 'WARNING', $3, $4, 'PART', $5, NOW())`,
                        [organizationId, admin.id, title, message, part.id]
                    );
                }

                const io = getIo();
                if (io) {
                    io.to(`org:${organizationId}`).emit('part.low_stock', {
                        partId: part.id,
                        partCode: part.part_code,
                        partName: part.name,
                        currentStock,
                        threshold,
                    });
                }
            }
        } else {
            if (part.low_stock_alerted) {
                await query(
                    `UPDATE parts SET low_stock_alerted = false WHERE id = $1`,
                    [part.id]
                );
            }
        }
    }

    formatPart(row) {
        if (!row) return null;
        return {
            id: row.id,
            organizationId: row.organization_id,
            partCode: row.part_code,
            name: row.name,
            category: row.category || 'General',
            description: row.description || '',
            purchasePrice: parseFloat(row.purchase_price || 0),
            sellingPrice: parseFloat(row.selling_price || 0),
            unit: row.unit || 'PCS',
            currentStock: parseFloat(row.current_stock || 0),
            lowStockThreshold: parseFloat(row.low_stock_threshold || 5),
            lowStockAlerted: !!row.low_stock_alerted,
            isActive: !!row.is_active,
            isLowStock: parseFloat(row.current_stock || 0) <= parseFloat(row.low_stock_threshold || 5),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    }
}

module.exports = new PartService();