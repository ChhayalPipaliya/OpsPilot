const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { query, closeDbPool } = require('../src/config/db');
const env = require('../src/config/env');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappCloudClient = require('../src/services/whatsappCloudClient');
const WhatsAppProvider = require('../src/services/providers/whatsappProvider');

describe('PHASE 1 — WHATSAPP CLOUD API CLIENT, MIGRATION & PROVIDER', () => {
    let originalFetch;

    before(() => {
        originalFetch = global.fetch;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }
    });

    after(async () => {
        global.fetch = originalFetch;
        await closeDbPool().catch(() => {});
    });

    test('Migration 024 tables and notification_deliveries.read_at exist in database', async () => {
        const res = await query(
            `SELECT table_name
             FROM information_schema.tables
             WHERE table_schema = 'public'
               AND table_name IN ('organization_whatsapp_accounts', 'whatsapp_conversations', 'whatsapp_messages')
             ORDER BY table_name`
        );
        assert.deepStrictEqual(
            res.rows.map((r) => r.table_name),
            ['organization_whatsapp_accounts', 'whatsapp_conversations', 'whatsapp_messages']
        );

        const colRes = await query(
            `SELECT column_name FROM information_schema.columns
             WHERE table_name = 'notification_deliveries' AND column_name = 'read_at'`
        );
        assert.strictEqual(colRes.rows.length, 1);
    });

    test('WhatsAppCloudClient.sendTextMessage sends proper Meta Graph API payload', async () => {
        let capturedUrl = null;
        let capturedOpts = null;

        global.fetch = async (url, opts) => {
            capturedUrl = url;
            capturedOpts = opts;
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    messaging_product: 'whatsapp',
                    contacts: [{ wa_id: '919876543210' }],
                    messages: [{ id: 'wamid.test123' }],
                }),
            };
        };

        const res = await whatsappCloudClient.sendTextMessage({
            phoneNumberId: '1234567890',
            accessToken: 'secret_meta_token',
            to: '+91 98765 43210',
            body: 'Your AC service is confirmed!',
        });

        assert.ok(capturedUrl.includes('/1234567890/messages'));
        assert.strictEqual(capturedOpts.headers.Authorization, 'Bearer secret_meta_token');
        const parsedBody = JSON.parse(capturedOpts.body);
        assert.strictEqual(parsedBody.to, '919876543210');
        assert.strictEqual(parsedBody.text.body, 'Your AC service is confirmed!');
        assert.strictEqual(res.messageId, 'wamid.test123');
    });

    test('WhatsAppProvider uses MockNotificationProvider when DEMO_MODE is true', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        try {
            const provider = new WhatsAppProvider();
            const res = await provider.send({
                recipient: '+919876543210',
                body: 'Demo message',
                metadata: { organizationId: '00000000-0000-0000-0000-000000000000' },
            });
            assert.strictEqual(res.success, true);
            assert.strictEqual(res.provider, 'mock_notification_provider');
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('WhatsAppProvider returns WHATSAPP_NOT_CONFIGURED when DEMO_MODE is false and org has no connected number', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = false;
        try {
            const provider = new WhatsAppProvider();
            const res = await provider.send({
                recipient: '+919876543210',
                body: 'Live message',
                metadata: { organizationId: '00000000-0000-0000-0000-000000000099' },
            });
            assert.strictEqual(res.success, false);
            assert.strictEqual(res.errorCode, 'WHATSAPP_NOT_CONFIGURED');
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('WhatsAppProvider decrypts per-org token and dispatches via WhatsAppCloudClient when connected', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = false;

        const orgRes = await query(`SELECT id FROM organizations LIMIT 1`);
        assert.ok(orgRes.rows.length > 0);
        const orgId = orgRes.rows[0].id;

        const encryptedToken = encryptGatewaySecret('live_org_waba_token');
        await query(
            `INSERT INTO organization_whatsapp_accounts (organization_id, waba_id, phone_number_id, encrypted_access_token, status)
             VALUES ($1, 'waba_test_1', 'phone_id_test_1', $2, 'CONNECTED')
             ON CONFLICT (organization_id) DO UPDATE
             SET phone_number_id = EXCLUDED.phone_number_id,
                 encrypted_access_token = EXCLUDED.encrypted_access_token,
                 status = 'CONNECTED'`,
            [orgId, encryptedToken]
        );

        global.fetch = async (url, opts) => ({
            ok: true,
            status: 200,
            json: async () => {
                assert.strictEqual(opts.headers.Authorization, 'Bearer live_org_waba_token');
                return { messages: [{ id: 'wamid.live_999' }], contacts: [{ wa_id: '919876543210' }] };
            },
        });

        try {
            const provider = new WhatsAppProvider();
            const res = await provider.send({
                recipient: '+919876543210',
                body: 'Real Cloud API test',
                metadata: { organizationId: orgId },
            });
            assert.strictEqual(res.success, true);
            assert.strictEqual(res.providerMessageId, 'wamid.live_999');
            assert.strictEqual(res.status, 'SENT');
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
            await query(`DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1 AND phone_number_id = 'phone_id_test_1'`, [orgId]);
        }
    });
});
