const db = require('../db');

class AutomationRuleController {
    async listRules(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const query = `
                SELECT 
                    r.*,
                    t.name as template_name,
                    t.subject as template_subject,
                    t.body as template_body
                FROM automation_rules r
                LEFT JOIN notification_templates t ON r.template_id = t.id
                WHERE r.organization_id = $1
                ORDER BY r.event_key ASC, r.channel ASC
            `;
            const result = await db.query(query, [organizationId]);
            return res.json({ success: true, data: result.rows });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async createRule(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const {name, eventKey, channel, delaySeconds = 0, templateId, conditions = {}, isEnabled = true } = req.body;

            if (!name || !eventKey || !channel) {
                return res.status(400).json({
                    success: false,
                    error: 'Rule name, eventKey, and channel are required.',
                });
            }

            const query = `
                INSERT INTO automation_rules (
                    organization_id, name, event_key, channel, delay_seconds,
                    template_id, conditions, is_enabled, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *
            `;

            const result = await db.query(query, [
                organizationId,
                name,
                eventKey.toUpperCase(),
                channel.toUpperCase(),
                parseInt(delaySeconds, 10) || 0,
                templateId || null,
                JSON.stringify(conditions),
                isEnabled,
                userId,
            ]);

            return res.status(201).json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async updateRule(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { id } = req.params;
            const { name, eventKey, channel, delaySeconds, templateId, conditions, isEnabled } = req.body;
            const fields = [];
            const params = [id, organizationId];

            if (name !== undefined) {
                params.push(name);
                fields.push(`name = $${params.length}`);
            }
            if (eventKey !== undefined) {
                params.push(eventKey.toUpperCase());
                fields.push(`event_key = $${params.length}`);
            }
            if (channel !== undefined) {
                params.push(channel.toUpperCase());
                fields.push(`channel = $${params.length}`);
            }
            if (delaySeconds !== undefined) {
                params.push(parseInt(delaySeconds, 10) || 0);
                fields.push(`delay_seconds = $${params.length}`);
            }
            if (templateId !== undefined) {
                params.push(templateId);
                fields.push(`template_id = $${params.length}`);
            }
            if (conditions !== undefined) {
                params.push(JSON.stringify(conditions));
                fields.push(`conditions = $${params.length}`);
            }
            if (isEnabled !== undefined) {
                params.push(isEnabled);
                fields.push(`is_enabled = $${params.length}`);
            }

            fields.push(`updated_at = CURRENT_TIMESTAMP`);
            const query = `
                UPDATE automation_rules
                SET ${fields.join(', ')}
                WHERE id = $1 AND organization_id = $2
                RETURNING *
            `;

            const result = await db.query(query, params);
            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, error: 'Automation rule not found' });
            }

            return res.json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async deleteRule(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { id } = req.params;

            const result = await db.query(
                `DELETE FROM automation_rules WHERE id = $1 AND organization_id = $2 RETURNING id`,
                [id, organizationId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, error: 'Automation rule not found' });
            }

            return res.json({ success: true, message: 'Automation rule removed successfully' });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = new AutomationRuleController();