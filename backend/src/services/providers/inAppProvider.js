const BaseProvider = require('./baseProvider');
const db = require('../../db');
const logger = require('../../utils/logger');

class InAppProvider extends BaseProvider {
    constructor() {
        super('in_app_internal', 'IN_APP');
    }

    async send({ recipient, subject, body, metadata = {} }) {
        try {
            const organizationId = metadata.organizationId;
            let targetUserId = metadata.userId;

            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
            if (uuidRegex.test(recipient)) {
                targetUserId = recipient;
            }

            if (!targetUserId && organizationId) {
                const userRes = await db.query(
                    `SELECT id FROM users WHERE organization_id = $1 AND role IN ('OWNER', 'ADMIN') LIMIT 1`,
                    [organizationId]
                );
                if (userRes.rows.length > 0) {
                    targetUserId = userRes.rows[0].id;
                }
            }

            if (!targetUserId || !organizationId) {
                return {
                    success: false,
                    provider: this.name,
                    status: 'FAILED',
                    error: 'In-app notification requires a target user_id and organization_id',
                    errorCode: 'MISSING_TARGET_USER',
                };
            }

            const query = `
                INSERT INTO in_app_notifications (
                    organization_id, user_id, type, title, message, entity_type, entity_id
                ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id, created_at
            `;
            const res = await db.query(query, [
                organizationId,
                targetUserId,
                metadata.type || 'INFO',
                subject || 'OpsPilot Notification',
                body,
                metadata.entityType || null,
                metadata.entityId || null,
            ]);

            const notifId = res.rows[0].id;
            return {
                success: true,
                provider: this.name,
                providerMessageId: notifId,
                status: 'DELIVERED',
            };
        } catch (err) {
            return {
                success: false,
                provider: this.name,
                status: 'FAILED',
                error: err.message,
                errorCode: 'IN_APP_PERSIST_ERROR',
            };
        }
    }
}

module.exports = InAppProvider;