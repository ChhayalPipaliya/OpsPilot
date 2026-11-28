const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappCloudClient = require('../src/services/whatsappCloudClient');
const WhatsAppProvider = require('../src/services/providers/whatsappProvider');
const whatsappWebhookService = require('../src/services/whatsappWebhookService');
const whatsappBotService = require('../src/services/whatsappBotService');

describe('STEP 6 — WHATSAPP CUSTOMER MESSAGING ENGINE', () => {
    let orgId;
    let convId;
    let accountId;
    let prevDemoMode;

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        const orgRes = await query(`SELECT id FROM organizations LIMIT 1`);
        orgId = orgRes.rows[0].id;

        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const encrypted = encryptGatewaySecret('live_step6_secret_token');
        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, status
             ) VALUES ($1, 'waba_step6', 'pn_step6', $2, 'CONNECTED')
             RETURNING id`,
            [orgId, encrypted]
        );
        accountId = accRes.rows[0].id;

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_phone, state
             ) VALUES ($1, $2, '919800099887', 'IDLE')
             RETURNING id`,
            [orgId, accountId]
        );
        convId = convRes.rows[0].id;

        try {
            const redis = getRedisClient();
            await redis.del('opspilot:wa:out:step6_dedup_1');
        } catch {}
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('WhatsAppCloudClient supports interactive buttons, lists, documents, and permanent vs transient error classification', async () => {
        const originalFetch = global.fetch;
        const calls = [];
        global.fetch = async (url, opts) => {
            calls.push({ url, body: JSON.parse(opts.body) });
            return {
                ok: true,
                status: 200,
                json: async () => ({ messages: [{ id: `wamid.step6_${calls.length}` }], contacts: [{ wa_id: '919800099887' }] }),
            };
        };

        try {
            const btnRes = await whatsappCloudClient.sendInteractiveButtons({
                phoneNumberId: 'pn_step6',
                accessToken: 'tok',
                to: '+91 98000 99887',
                body: 'Confirm your booking?',
                buttons: [{ id: 'YES', title: 'Confirm' }, { id: 'NO', title: 'Cancel' }],
            });
            assert.strictEqual(btnRes.messageId, 'wamid.step6_1');
            assert.strictEqual(calls[0].body.type, 'interactive');
            assert.strictEqual(calls[0].body.interactive.type, 'button');

            const listRes = await whatsappCloudClient.sendInteractiveList({
                phoneNumberId: 'pn_step6',
                accessToken: 'tok',
                to: '+91 98000 99887',
                body: 'Choose a service:',
                buttonText: 'Services',
                sections: [{ title: 'AC', rows: [{ id: 'ac_srv', title: 'AC Service' }] }],
            });
            assert.strictEqual(listRes.messageId, 'wamid.step6_2');
            assert.strictEqual(calls[1].body.interactive.type, 'list');

            const docRes = await whatsappCloudClient.sendDocumentMessage({
                phoneNumberId: 'pn_step6',
                accessToken: 'tok',
                to: '+91 98000 99887',
                documentUrl: 'https://example.com/invoice.pdf',
                filename: 'INV-001.pdf',
                caption: 'Your invoice',
            });
            assert.strictEqual(docRes.messageId, 'wamid.step6_3');
            assert.strictEqual(calls[2].body.type, 'document');
            assert.strictEqual(calls[2].body.document.filename, 'INV-001.pdf');

            assert.strictEqual(whatsappCloudClient.isPermanentError({ code: 131047, status: 400 }), true);
            assert.strictEqual(whatsappCloudClient.isPermanentError({ code: 190, status: 401 }), true);
            assert.strictEqual(whatsappCloudClient.isPermanentError({ status: 429 }), false);
            assert.strictEqual(whatsappCloudClient.isPermanentError({ status: 503 }), false);
        } finally {
            global.fetch = originalFetch;
        }
    });

    test('WhatsAppProvider dispatches interactive/document/template and flags permanentFailure on Meta 400/131047', async () => {
        env.NOTIFICATIONS.DEMO_MODE = false;
        const provider = new WhatsAppProvider();
        const originalFetch = global.fetch;

        try {
            global.fetch = async () => ({
                ok: false,
                status: 400,
                json: async () => ({ error: { code: 131047, message: 'Re-engagement message required' } }),
            });
            const errRes = await provider.send({
                recipient: '919800099887',
                body: 'Free-form outside 24h window',
                metadata: { organizationId: orgId },
            });
            assert.strictEqual(errRes.success, false);
            assert.strictEqual(errRes.permanentFailure, true);
            assert.strictEqual(errRes.errorCode, '131047');

            global.fetch = async () => ({
                ok: true,
                status: 200,
                json: async () => ({ messages: [{ id: 'wamid.step6_provider_doc' }] }),
            });
            const okRes = await provider.send({
                recipient: '919800099887',
                body: 'Invoice attached',
                metadata: {
                    organizationId: orgId,
                    documentUrl: 'https://example.com/inv.pdf',
                    filename: 'inv.pdf',
                },
            });
            assert.strictEqual(okRes.success, true);
            assert.strictEqual(okRes.status, 'SENT');
            assert.strictEqual(okRes.providerMessageId, 'wamid.step6_provider_doc');
        } finally {
            global.fetch = originalFetch;
        }
    });

    test('Status callback updates whatsapp_messages from SENT -> DELIVERED -> READ; 24h window & outgoing dedup work', async () => {
        env.NOTIFICATIONS.DEMO_MODE = true;
        await query(
            `INSERT INTO whatsapp_messages (
                organization_id, conversation_id, wa_message_id, direction, message_type, content, status
             ) VALUES ($1, $2, 'wamid.step6_cb_1', 'OUTBOUND', 'text', 'Booking confirmed', 'SENT')`,
            [orgId, convId]
        );

        await whatsappWebhookService.processStatusEvent({ waMessageId: 'wamid.step6_cb_1', status: 'DELIVERED' });
        let row = await query(`SELECT status FROM whatsapp_messages WHERE wa_message_id = 'wamid.step6_cb_1'`);
        assert.strictEqual(row.rows[0].status, 'DELIVERED');

        await whatsappWebhookService.processStatusEvent({ waMessageId: 'wamid.step6_cb_1', status: 'READ' });
        row = await query(`SELECT status FROM whatsapp_messages WHERE wa_message_id = 'wamid.step6_cb_1'`);
        assert.strictEqual(row.rows[0].status, 'READ');

        // 24h window check
        assert.strictEqual(await whatsappBotService.isWithinServiceWindow(convId), false);
        await query(
            `INSERT INTO whatsapp_messages (
                organization_id, conversation_id, wa_message_id, direction, message_type, content, status
             ) VALUES ($1, $2, 'wamid.step6_in_1', 'INBOUND', 'text', 'Hi', 'RECEIVED')`,
            [orgId, convId]
        );
        assert.strictEqual(await whatsappBotService.isWithinServiceWindow(convId), true);

        // Outgoing dedup via idempotencyKey
        const accObj = { organization_id: orgId, phone_number_id: 'pn_step6', encrypted_access_token: '' };
        const first = await whatsappBotService._sendReply({
            account: accObj,
            conversationId: convId,
            to: '919800099887',
            body: 'Once only',
            idempotencyKey: 'step6_dedup_1',
        });
        assert.strictEqual(first.status, 'SENT');

        const second = await whatsappBotService._sendReply({
            account: accObj,
            conversationId: convId,
            to: '919800099887',
            body: 'Once only',
            idempotencyKey: 'step6_dedup_1',
        });
        assert.strictEqual(second.deduplicated, true);
    });
});
