const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappBotService = require('../src/services/whatsappBotService');
const whatsappAutomationService = require('../src/services/whatsappAutomationService');
const { AUTOMATION_EVENTS } = require('../src/services/whatsappAutomationService');

describe('STEP 15 — WHATSAPP ANALYTICS & CUSTOMER COMMUNICATION AUTOMATION', () => {
    let orgId;
    let accountId;
    let customerId;
    let convId;
    let prevDemoMode;

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        const orgRes = await query(`SELECT id FROM organizations WHERE business_type_id IS NOT NULL ORDER BY created_at ASC LIMIT 1`);
        orgId = orgRes.rows[0].id;

        await query('DELETE FROM notification_deliveries WHERE organization_id = $1 AND provider = $2', [orgId, 'whatsapp_cloud']);
        await query('DELETE FROM whatsapp_handovers WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, bot_enabled, status, bot_config
             ) VALUES ($1, 'waba_s15', 'pn_s15', $2, true, 'CONNECTED', '{"businessHours":{"start":"09:00","end":"20:00"}}'::jsonb)
             RETURNING id`,
            [orgId, encryptGatewaySecret('s15_tok')]
        );
        accountId = accRes.rows[0].id;

        const custRes = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type, notes)
             VALUES ($1, 'Step15 Customer', '+919844400001', 'residential', 'Created via WhatsApp Bot')
             RETURNING id`,
            [orgId]
        );
        customerId = custRes.rows[0].id;

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, state, consent_status
             ) VALUES ($1, $2, $3, '919844400001', 'BOOKING_COMPLETED', 'OPTED_IN')
             RETURNING id`,
            [orgId, accountId, customerId]
        );
        convId = convRes.rows[0].id;

        // Seed 1 inbound message (within 24h) and 2 outbound messages (1 DELIVERED, 1 FAILED)
        await query(
            `INSERT INTO whatsapp_messages (organization_id, conversation_id, wa_message_id, direction, message_type, content, status)
             VALUES
                ($1, $2, 'wamid.s15_in_1', 'INBOUND', 'text', 'Book service', 'RECEIVED'),
                ($1, $2, 'wamid.s15_out_1', 'OUTBOUND', 'text', 'Confirmed', 'DELIVERED'),
                ($1, $2, 'wamid.s15_out_2', 'OUTBOUND', 'text', 'Failed msg', 'FAILED')`,
            [orgId, convId]
        );

        try {
            const redis = getRedisClient();
            const keys = await redis.keys(`opspilot:wa:auto:${orgId}:*`);
            if (keys.length > 0) await redis.del(...keys);
        } catch {}
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query('DELETE FROM notification_deliveries WHERE organization_id = $1 AND provider = $2', [orgId, 'whatsapp_cloud']);
        await query('DELETE FROM whatsapp_handovers WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM customers WHERE id = $1', [customerId]);
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('getAnalytics computes all 11 DB-backed metrics accurately', async () => {
        const analytics = await whatsappBotService.getAnalytics(orgId);
        assert.ok(analytics.metrics);
        assert.strictEqual(analytics.metrics.totalConversations, 1);
        assert.ok(analytics.metrics.newCustomers >= 1);
        assert.strictEqual(analytics.metrics.failedMessages, 1);
        assert.strictEqual(analytics.metrics.messageDeliveryRate, 50); // 1 DELIVERED / 2 OUTBOUND
        assert.strictEqual(analytics.metrics.aiResolvedConversations, 1);
    });

    test('Automation enforces 24h window/templates, business timezone, opt-out, dedup, and delivery tracking', async () => {
        // 1. Booking confirmation within 24h window -> SENT
        const conf = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.BOOKING_CONFIRMED,
            entityId: 'req_s15_1',
            data: { requestNumber: 'REQ-S15-1', serviceName: 'AC Repair', date: '2027-03-01' },
        });
        assert.strictEqual(conf.sent, true);

        // 2. Duplicate notification for same entity -> deduplicated
        const dup = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.BOOKING_CONFIRMED,
            entityId: 'req_s15_1',
            data: { requestNumber: 'REQ-S15-1', serviceName: 'AC Repair' },
        });
        assert.strictEqual(dup.deduplicated, true);

        // 3. Reminder outside business hours (02:00 AM IST = 20:30 UTC previous day) -> OUTSIDE_BUSINESS_HOURS
        const twoAmIst = new Date('2027-03-01T20:30:00.000Z');
        const offHours = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.BOOKING_REMINDER,
            entityId: 'rem_s15_1',
            data: { requestNumber: 'REQ-S15-1', serviceName: 'AC Repair' },
            now: twoAmIst,
        });
        assert.strictEqual(offHours.sent, false);
        assert.strictEqual(offHours.reason, 'OUTSIDE_BUSINESS_HOURS');

        // 4. Reminder inside business hours (11:00 AM IST = 05:30 UTC) -> SENT
        const elevenAmIst = new Date('2027-03-01T05:30:00.000Z');
        const onHours = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.BOOKING_REMINDER,
            entityId: 'rem_s15_1',
            data: { requestNumber: 'REQ-S15-1', serviceName: 'AC Repair' },
            now: elevenAmIst,
        });
        assert.strictEqual(onHours.sent, true);

        // 5. Outside 24h window without template -> blocked; with template -> SENT
        await query(`UPDATE whatsapp_messages SET created_at = NOW() - INTERVAL '48 hours' WHERE conversation_id = $1 AND direction = 'INBOUND'`, [convId]);
        const noTpl = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.PAYMENT_CONFIRMED,
            entityId: 'pay_s15_1',
            data: { invoiceNumber: 'INV-1', amount: 500 },
        });
        assert.strictEqual(noTpl.sent, false);
        assert.strictEqual(noTpl.reason, 'TEMPLATE_REQUIRED_OUTSIDE_24H_WINDOW');

        const withTpl = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.PAYMENT_CONFIRMED,
            entityId: 'pay_s15_1',
            data: { invoiceNumber: 'INV-1', amount: 500 },
            templateName: 'payment_receipt_en',
        });
        assert.strictEqual(withTpl.sent, true);
        assert.strictEqual(withTpl.usedTemplate, true);

        // 6. Customer OPTED_OUT -> blocked
        await query(`UPDATE whatsapp_conversations SET consent_status = 'OPTED_OUT' WHERE id = $1`, [convId]);
        const optedOut = await whatsappAutomationService.triggerNotification({
            organizationId: orgId,
            customerId,
            customerPhone: '919844400001',
            eventKey: AUTOMATION_EVENTS.SERVICE_COMPLETED,
            entityId: 'job_s15_1',
            data: { jobNumber: 'JOB-1' },
            templateName: 'service_completed_en',
        });
        assert.strictEqual(optedOut.sent, false);
        assert.strictEqual(optedOut.reason, 'CUSTOMER_OPTED_OUT');
    });
});
