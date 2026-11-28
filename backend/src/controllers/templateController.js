const db = require('../db');
const templateEngine = require('../services/templateEngine');

class TemplateController {
    async listTemplates(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { channel, key } = req.query;

            const conditions = ['(organization_id = $1 OR organization_id IS NULL)'];
            const params = [organizationId];

            if (channel) {
                params.push(channel.toUpperCase());
                conditions.push(`channel = $${params.length}`);
            }

            if (key) {
                params.push(key.toUpperCase());
                conditions.push(`key = $${params.length}`);
            }

            const query = `
                SELECT * FROM notification_templates
                WHERE ${conditions.join(' AND ')}
                ORDER BY key ASC, channel ASC, organization_id NULLS LAST
            `;

            const result = await db.query(query, params);
            return res.json({
                success: true,
                data: result.rows,
                allowedVariables: templateEngine.ALLOWED_VARIABLES,
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async getTemplateById(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { id } = req.params;

            const query = `
                SELECT * FROM notification_templates
                WHERE id = $1 AND (organization_id = $2 OR organization_id IS NULL)
            `;
            const result = await db.query(query, [id, organizationId]);

            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, error: 'Template not found' });
            }

            return res.json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async createTemplate(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { key, channel, name, subject, body, businessTypeId } = req.body;

            if (!key || !channel || !name || !body) {
                return res.status(400).json({
                    success: false,
                    error: 'Event key, channel, name, and body are required.',
                });
            }

            const validation = templateEngine.validateTemplate({ channel, subject, body });
            if (!validation.valid) {
                return res.status(400).json({
                    success: false,
                    error: 'Template validation failed.',
                    details: validation.errors,
                });
            }

            const query = `
                INSERT INTO notification_templates (
                    organization_id, business_type_id, key, channel, name, subject, body, variables, is_active
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
                RETURNING *
            `;

            const result = await db.query(query, [
                organizationId,
                businessTypeId || null,
                key.toUpperCase(),
                channel.toUpperCase(),
                name,
                subject || null,
                body,
                JSON.stringify(validation.variables),
            ]);

            return res.status(201).json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async updateTemplate(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { id } = req.params;
            const { name, subject, body, isActive } = req.body;

            const existingRes = await db.query(
                `SELECT * FROM notification_templates WHERE id = $1 AND organization_id = $2`,
                [id, organizationId]
            );

            if (existingRes.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: 'Custom template not found. System templates cannot be directly modified; create an override instead.',
                });
            }

            const existing = existingRes.rows[0];
            const newSubject = subject !== undefined ? subject : existing.subject;
            const newBody = body !== undefined ? body : existing.body;

            const validation = templateEngine.validateTemplate({
                channel: existing.channel,
                subject: newSubject,
                body: newBody,
            });

            if (!validation.valid) {
                return res.status(400).json({
                    success: false,
                    error: 'Template validation failed.',
                    details: validation.errors,
                });
            }

            const query = `
                UPDATE notification_templates
                SET name = COALESCE($1, name),
                    subject = $2,
                    body = $3,
                    variables = $4,
                    is_active = COALESCE($5, is_active),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $6 AND organization_id = $7
                RETURNING *
            `;

            const result = await db.query(query, [
                name,
                newSubject,
                newBody,
                JSON.stringify(validation.variables),
                isActive,
                id,
                organizationId,
            ]);

            return res.json({ success: true, data: result.rows[0] });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    async deleteTemplate(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const { id } = req.params;

            const result = await db.query(
                `DELETE FROM notification_templates WHERE id = $1 AND organization_id = $2 RETURNING id`,
                [id, organizationId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: 'Template not found or is a protected system template.',
                });
            }

            return res.json({ success: true, message: 'Template removed successfully.' });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = new TemplateController();