const { query } = require('../config/db');


class PlatformAuditService {
    async logAction({
        adminId,
        adminEmail,
        action,
        entityType = null,
        entityId = null,
        organizationId = null,
        reason = null,
        metadata = {},
        result = 'SUCCESS',
        ipAddress = null,
    }) {
        try {
            await query(
                `INSERT INTO platform_audit_logs (
                    admin_id, admin_email, action, entity_type, entity_id,
                    organization_id, reason, metadata, result, ip_address
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [ adminId || null, adminEmail || 'system', action, entityType, entityId ? String(entityId) : null, organizationId || null, reason, JSON.stringify(metadata), result, ipAddress]
            );

            logger.info(
                `[PlatformAudit] [${action}] Admin: ${adminEmail} | Entity: ${entityType}/${entityId} | Org: ${organizationId || 'N/A'} | Result: ${result}`
            );
        } catch (err) {
            logger.error(`[PlatformAudit] Failed to write audit log for action ${action}: ${err.message}`);
        }
    }

    async getAuditLogs({ page = 1, limit = 50, action, organizationId, adminId, fromDate, toDate } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        if (action) {
            conditions.push(`pal.action = $${idx++}`);
            params.push(action);
        }
        if (organizationId) {
            conditions.push(`pal.organization_id = $${idx++}`);
            params.push(organizationId);
        }
        if (adminId) {
            conditions.push(`pal.admin_id = $${idx++}`);
            params.push(adminId);
        }
        if (fromDate) {
            conditions.push(`pal.created_at >= $${idx++}`);
            params.push(fromDate);
        }
        if (toDate) {
            conditions.push(`pal.created_at <= $${idx++}`);
            params.push(toDate);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const offset = (page - 1) * limit;

        const [rowsRes, countRes] = await Promise.all([
            query(
                `SELECT pal.id, pal.admin_id, pal.admin_email, pal.action,
                    pal.entity_type, pal.entity_id, pal.organization_id,
                    pal.reason, pal.metadata, pal.result, pal.ip_address, pal.created_at,
                    o.name as organization_name
                FROM platform_audit_logs pal
                LEFT JOIN organizations o ON o.id = pal.organization_id
                ${whereClause}
                ORDER BY pal.created_at DESC
                LIMIT $${idx} OFFSET $${idx + 1}`,
                [...params, limit, offset]
            ),
            query(
                `SELECT COUNT(*) as total FROM platform_audit_logs pal ${whereClause}`,
                params
            ),
        ]);

        return {
            logs: rowsRes.rows.map((r) => ({
                id: r.id,
                adminId: r.admin_id,
                adminEmail: r.admin_email,
                action: r.action,
                entityType: r.entity_type,
                entityId: r.entity_id,
                organizationId: r.organization_id,
                organizationName: r.organization_name,
                reason: r.reason,
                metadata: r.metadata,
                result: r.result,
                ipAddress: r.ip_address,
                createdAt: r.created_at,
            })),
            pagination: {
                page,
                limit,
                total: parseInt(countRes.rows[0].total, 10),
                totalPages: Math.ceil(parseInt(countRes.rows[0].total, 10) / limit),
            },
        };
    }
}

module.exports = new PlatformAuditService();