const db = require('../db');

class NotificationController {
    async getInAppNotifications(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const { page = 1, limit = 20, unreadOnly = false } = req.query;

            const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
            const conditions = ['organization_id = $1 AND user_id = $2'];
            const params = [organizationId, userId];

            if (unreadOnly === 'true' || unreadOnly === true) {
                conditions.push('is_read = false');
            }

            const whereSql = conditions.join(' AND ');
            const countRes = await db.query(`SELECT COUNT(*) FROM in_app_notifications WHERE ${whereSql}`, params);
            const total = parseInt(countRes.rows[0].count, 10);

            const unreadCountRes = await db.query(
                `SELECT COUNT(*) FROM in_app_notifications WHERE organization_id = $1 AND user_id = $2 AND is_read = false`,
                [organizationId, userId]
            );
            const unreadCount = parseInt(unreadCountRes.rows[0].count, 10);

            params.push(parseInt(limit, 10), offset);
            const dataRes = await db.query(
                `SELECT * FROM in_app_notifications
                WHERE ${whereSql}
                ORDER BY created_at DESC
                LIMIT $${params.length - 1} OFFSET $${params.length}`,
                params
            );

            return res.json({
                success: true,
                data: dataRes.rows,
                unreadCount,
                pagination: {
                    page: parseInt(page, 10),
                    limit: parseInt(limit, 10),
                    total,
                    pages: Math.ceil(total / parseInt(limit, 10)),
                },
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async markAsRead(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const notifId = req.params.id;

            const result = await db.query(
                `UPDATE in_app_notifications
                SET is_read = true
                WHERE id = $1 AND organization_id = $2 AND user_id = $3
                RETURNING *`,
                [notifId, organizationId, userId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, error: 'Notification not found' });
            }

            return res.json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async markAllAsRead(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;

            await db.query(
                `UPDATE in_app_notifications
                SET is_read = true
                WHERE organization_id = $1 AND user_id = $2 AND is_read = false`,
                [organizationId, userId]
            );

            return res.json({ success: true, message: 'All notifications marked as read' });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async getDeliveries(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { status, channel, customerId, page = 1, limit = 20 } = req.query;
            const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
            const conditions = ['d.organization_id = $1'];
            const params = [organizationId];

            if (status) {
                params.push(status.toUpperCase());
                conditions.push(`d.status = $${params.length}`);
            }

            if (channel) {
                params.push(channel.toUpperCase());
                conditions.push(`d.channel = $${params.length}`);
            }

            if (customerId) {
                params.push(customerId);
                conditions.push(`e.customer_id = $${params.length}`);
            }

            const whereSql = conditions.join(' AND ');
            const countQuery = `
                SELECT COUNT(*) 
                FROM notification_deliveries d
                LEFT JOIN notification_events e ON d.event_id = e.id
                WHERE ${whereSql}
            `;
            const countRes = await db.query(countQuery, params);
            const total = parseInt(countRes.rows[0].count, 10);

            params.push(parseInt(limit, 10), offset);
            const dataQuery = `
                SELECT 
                    d.*,
                    e.event_key,
                    e.entity_type,
                    e.entity_id,
                    e.customer_id,
                    c.name as customer_name,
                    c.phone as customer_phone,
                    t.name as template_name
                FROM notification_deliveries d
                LEFT JOIN notification_events e ON d.event_id = e.id
                LEFT JOIN customers c ON e.customer_id = c.id
                LEFT JOIN notification_templates t ON d.template_id = t.id
                WHERE ${whereSql}
                ORDER BY d.created_at DESC
                LIMIT $${params.length - 1} OFFSET $${params.length}
            `;

            const dataRes = await db.query(dataQuery, params);
            return res.json({
                success: true,
                data: dataRes.rows,
                pagination: {
                    page: parseInt(page, 10),
                    limit: parseInt(limit, 10),
                    total,
                    pages: Math.ceil(total / parseInt(limit, 10)),
                },
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async getPreferences(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const resData = await db.query(
                `SELECT * FROM notification_preferences WHERE organization_id = $1`,
                [organizationId]
            );
            return res.json({ success: true, data: resData.rows });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async updatePreferences(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { preferences = [] } = req.body;

            for (const pref of preferences) {
                const { eventKey, channel, isEnabled, customerId, userId } = pref;
                if (!eventKey || !channel) continue;

                if (customerId) {
                    await db.query(
                        `INSERT INTO notification_preferences (
                            organization_id, customer_id, event_key, channel, is_enabled, updated_at
                        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
                        ON CONFLICT (organization_id, customer_id, event_key, channel)
                        DO UPDATE SET is_enabled = EXCLUDED.is_enabled, updated_at = CURRENT_TIMESTAMP`,
                        [organizationId, customerId, eventKey, channel, isEnabled]
                    );
                } else {
                    await db.query(
                        `INSERT INTO notification_preferences (
                            organization_id, user_id, event_key, channel, is_enabled, updated_at
                        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
                        ON CONFLICT (organization_id, user_id, event_key, channel)
                        DO UPDATE SET is_enabled = EXCLUDED.is_enabled, updated_at = CURRENT_TIMESTAMP`,
                        [organizationId, userId || req.user.id, eventKey, channel, isEnabled]
                    );
                }
            }

            const updated = await db.query(
                `SELECT * FROM notification_preferences WHERE organization_id = $1`,
                [organizationId]
            );

            return res.json({ success: true, data: updated.rows });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = new NotificationController();