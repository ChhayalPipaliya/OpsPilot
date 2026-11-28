const crypto = require('crypto');
const { query } = require('../config/db');
const { getRedisClient } = require('../config/redis');
const env = require('../config/env');
const WhatsAppProvider = require('./providers/whatsappProvider');
const whatsappBotService = require('./whatsappBotService');

const AUTOMATION_EVENTS = {
    BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
    BOOKING_REMINDER: 'BOOKING_REMINDER',
    BOOKING_RESCHEDULED: 'BOOKING_RESCHEDULED',
    TECHNICIAN_ASSIGNED: 'TECHNICIAN_ASSIGNED',
    SERVICE_COMPLETED: 'SERVICE_COMPLETED',
    INVOICE_ISSUED: 'INVOICE_ISSUED',
    PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
};

const EVENT_MESSAGES = {
    BOOKING_CONFIRMED: (d) => `✅ Your booking *${d.requestNumber || ''}* for *${d.serviceName || 'service'}* is confirmed${d.date ? ` for ${d.date}` : ''}.`,
    BOOKING_REMINDER: (d) => `⏰ Reminder: Your *${d.serviceName || 'service'}* appointment (*${d.requestNumber || ''}*) is scheduled for ${d.date || 'today'}${d.time ? ` at ${d.time}` : ''}.`,
    BOOKING_RESCHEDULED: (d) => `📅 Your booking *${d.requestNumber || ''}* has been rescheduled to ${d.date || 'the new date'}${d.time ? ` at ${d.time}` : ''}.`,
    TECHNICIAN_ASSIGNED: (d) => `🔧 Technician *${d.technicianName || 'our specialist'}* has been assigned to your job *${d.jobNumber || ''}*.`,
    SERVICE_COMPLETED: (d) => `🎉 Your service job *${d.jobNumber || ''}* is now marked *COMPLETED*. Thank you for choosing ${d.orgName || 'us'}!`,
    INVOICE_ISSUED: (d) => `🧾 Invoice *${d.invoiceNumber || ''}* for ₹${Number(d.amount || 0).toFixed(2)} has been generated.${d.link ? ` Pay securely: ${d.link}` : ''}`,
    PAYMENT_CONFIRMED: (d) => `💳 Payment of ₹${Number(d.amount || 0).toFixed(2)} received for invoice *${d.invoiceNumber || ''}*. Receipt: ${d.receiptNumber || 'Confirmed'}.`,
};

class WhatsAppAutomationService {
    constructor() {
        this.provider = new WhatsAppProvider();
    }

    isWithinBusinessHours(timezone = 'Asia/Kolkata', businessHours = { start: '08:00', end: '21:00' }, now = new Date()) {
        try {
            const fmt = new Intl.DateTimeFormat('en-GB', {
                timeZone: timezone || 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
            });
            const hhmm = fmt.format(now);
            const start = businessHours?.start || '08:00';
            const end = businessHours?.end || '21:00';
            return hhmm >= start && hhmm <= end;
        } catch {
            return true;
        }
    }

    async triggerNotification({
        organizationId,
        customerId,
        customerPhone,
        eventKey,
        entityId,
        data = {},
        templateName = null,
        templateComponents = [],
        now = new Date(),
    }) {
        if (!organizationId || !eventKey || !EVENT_MESSAGES[eventKey]) {
            return { sent: false, reason: 'INVALID_EVENT' };
        }

        // 1. Check org WhatsApp account & settings
        const accRes = await query(
            `SELECT a.*, o.name AS org_name, o.timezone AS org_timezone
             FROM organization_whatsapp_accounts a
             JOIN organizations o ON o.id = a.organization_id
             WHERE a.organization_id = $1 AND a.status = 'CONNECTED'
             LIMIT 1`,
            [organizationId]
        );
        if (accRes.rows.length === 0 || !accRes.rows[0].bot_enabled) {
            return { sent: false, reason: 'WHATSAPP_NOT_ENABLED' };
        }
        const account = accRes.rows[0];

        // 2. Check configurable automation_rules if defined for this org + event
        const ruleRes = await query(
            `SELECT is_enabled FROM automation_rules
             WHERE organization_id = $1 AND event_key = $2
             LIMIT 1`,
            [organizationId, eventKey]
        ).catch(() => ({ rows: [] }));
        if (ruleRes.rows.length > 0 && ruleRes.rows[0].is_enabled === false) {
            return { sent: false, reason: 'RULE_DISABLED' };
        }

        // 3. Respect business timezone for scheduled reminders
        if (eventKey === AUTOMATION_EVENTS.BOOKING_REMINDER) {
            const tz = account.org_timezone || 'Asia/Kolkata';
            const bh = account.bot_config?.businessHours || { start: '08:00', end: '21:00' };
            if (!this.isWithinBusinessHours(tz, bh, now)) {
                return { sent: false, reason: 'OUTSIDE_BUSINESS_HOURS' };
            }
        }

        // 4. Check customer opt-in / opt-out across conversation & notification_preferences
        const normalizedPhone = String(customerPhone || '').replace(/[^\d]/g, '');
        const convRes = await query(
            `SELECT id, consent_status, customer_phone
             FROM whatsapp_conversations
             WHERE organization_id = $1 AND (customer_id = $2 OR customer_phone = $3)
             ORDER BY updated_at DESC LIMIT 1`,
            [organizationId, customerId || null, normalizedPhone]
        );
        const conversation = convRes.rows[0] || null;
        if (conversation?.consent_status === 'OPTED_OUT') {
            return { sent: false, reason: 'CUSTOMER_OPTED_OUT' };
        }

        if (customerId) {
            const prefRes = await query(
                `SELECT is_enabled FROM notification_preferences
                 WHERE organization_id = $1 AND customer_id = $2 AND channel = 'WHATSAPP'
                 LIMIT 1`,
                [organizationId, customerId]
            ).catch(() => ({ rows: [] }));
            if (prefRes.rows.length > 0 && prefRes.rows[0].is_enabled === false) {
                return { sent: false, reason: 'PREFERENCE_OPTED_OUT' };
            }
        }

        const recipientPhone = normalizedPhone || conversation?.customer_phone;
        if (!recipientPhone) {
            return { sent: false, reason: 'MISSING_RECIPIENT_PHONE' };
        }

        // 5. Respect 24h messaging window when no approved template is supplied
        const withinWindow = conversation ? await whatsappBotService.isWithinServiceWindow(conversation.id) : false;
        if (!withinWindow && !templateName) {
            return { sent: false, reason: 'TEMPLATE_REQUIRED_OUTSIDE_24H_WINDOW' };
        }

        // 6. Prevent duplicate notifications via Redis idempotency lock
        const dedupKey = `opspilot:wa:auto:${organizationId}:${eventKey}:${entityId || recipientPhone}`;
        const redis = getRedisClient();
        if (redis) {
            try {
                const locked = await redis.set(dedupKey, '1', 'EX', 86400, 'NX');
                if (locked !== 'OK') {
                    return { sent: false, deduplicated: true, reason: 'DUPLICATE_NOTIFICATION' };
                }
            } catch {}
        }

        const body = EVENT_MESSAGES[eventKey]({ ...data, orgName: account.org_name });
        const sendRes = await this.provider.send({
            recipient: recipientPhone,
            body,
            metadata: {
                organizationId,
                ...(templateName ? { templateName, templateComponents } : {}),
            },
        });

        const waMessageId = sendRes.providerMessageId || (env.NOTIFICATIONS?.DEMO_MODE ? `wa_auto_${crypto.randomBytes(6).toString('hex')}` : null);
        const status = sendRes.success ? 'SENT' : 'FAILED';

        await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, provider_message_id, status
             ) VALUES ($1, 'WHATSAPP', $2, 'whatsapp_cloud', $3, $4)`,
            [organizationId, recipientPhone, waMessageId, status]
        ).catch(() => {});

        if (conversation) {
            await query(
                `INSERT INTO whatsapp_messages (
                    organization_id, conversation_id, wa_message_id, direction, message_type, content, status
                 ) VALUES ($1, $2, $3, 'OUTBOUND', $4, $5, $6)`,
                [organizationId, conversation.id, waMessageId, templateName ? 'template' : 'text', body, status]
            ).catch(() => {});
        }

        return {
            sent: sendRes.success,
            status,
            providerMessageId: waMessageId,
            usedTemplate: Boolean(templateName),
        };
    }
}

module.exports = new WhatsAppAutomationService();
module.exports.AUTOMATION_EVENTS = AUTOMATION_EVENTS;
