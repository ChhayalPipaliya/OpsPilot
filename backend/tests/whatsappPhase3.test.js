const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const queueService = require('../src/jobs/queueService');

let server;
let baseUrl;

function signMetaPayload(rawBodyStr, appSecret) {
    return `sha256=${crypto.createHmac('sha256', appSecret).update(Buffer.from(rawBodyStr, 'utf8')).digest('hex')}`;
}

describe('PHASE 3 — WHATSAPP WEBHOOK VERIFICATION, REPLAY PROTECTION & STATUS TRACKING', () => {
    const APP_SECRET = 'test_meta_app_secret_123456';
    const VERIFY_TOKEN = 'test_verify_token_123456';
    let prevSecret;
    let prevVerify;
    let prevEncKey;
    let ownerToken;
    let orgId;
    let customerId;
    const phoneNumberId = 'pn_phase3_001';

    before(async () => {
        prevSecret = env.WHATSAPP.META_APP_SECRET;
        prevVerify = env.WHATSAPP.WEBHOOK_VERIFY_TOKEN;
        prevEncKey = process.env.GATEWAY_ENCRYPTION_KEY;

        env.WHATSAPP.META_APP_SECRET = APP_SECRET;
        env.WHATSAPP.WEBHOOK_VERIFY_TOKEN = VERIFY_TOKEN;
        if (!prevEncKey && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });

        const loginRes = await fetch(`${baseUrl}/api/v1/auth/demo-login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ demoKey: 'role_owner' }),
        }).then((r) => r.json());

        ownerToken = loginRes.data.accessToken;
        orgId = loginRes.data.organization.id;

        await fetch(`${baseUrl}/api/v1/whatsapp/connect`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${ownerToken}`,
            },
            body: JSON.stringify({
                wabaId: 'waba_phase3_001',
                phoneNumberId,
                accessToken: 'phase3_secret_waba_token',
            }),
        });

        const custRes = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'WhatsApp Phase3 Customer', '+91 98111 22334', 'residential')
             RETURNING id`,
            [orgId]
        );
        customerId = custRes.rows[0].id;

        try {
            const redis = getRedisClient();
            await redis.del('opspilot:wa:dedup:wamid.phase3_msg_1');
        } catch {}
    });

    after(async () => {
        env.WHATSAPP.META_APP_SECRET = prevSecret;
        env.WHATSAPP.WEBHOOK_VERIFY_TOKEN = prevVerify;
        await queueService.drain();
        await query('DELETE FROM whatsapp_webhook_events WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM notification_deliveries WHERE provider_message_id = $1', ['wamid.phase3_outbound_1']);
        await query('DELETE FROM customers WHERE id = $1', [customerId]);
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('GET /api/v1/webhooks/whatsapp returns challenge on valid verify_token and 403 on mismatch', async () => {
        const badRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`);
        assert.strictEqual(badRes.status, 403);

        const goodRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=987654`);
        assert.strictEqual(goodRes.status, 200);
        const text = await goodRes.text();
        assert.strictEqual(text, '987654');
    });

    test('POST /api/v1/webhooks/whatsapp rejects missing or invalid X-Hub-Signature-256 (401)', async () => {
        const rawBody = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });

        const missingSig = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: rawBody,
        });
        assert.strictEqual(missingSig.status, 401);

        const badSig = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-hub-signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000',
            },
            body: rawBody,
        });
        assert.strictEqual(badSig.status, 401);
    });

    test('POST /api/v1/webhooks/whatsapp persists inbound message, links customer, and prevents duplicate replay', async () => {
        const payload = {
            object: 'whatsapp_business_account',
            entry: [
                {
                    changes: [
                        {
                            value: {
                                metadata: { phone_number_id: phoneNumberId, display_phone_number: '+91 98200 12345' },
                                contacts: [{ profile: { name: 'Ramesh' }, wa_id: '919811122334' }],
                                messages: [
                                    {
                                        id: 'wamid.phase3_msg_1',
                                        from: '919811122334',
                                        type: 'text',
                                        text: { body: 'I want AC servicing tomorrow' },
                                        timestamp: '1700000000',
                                    },
                                ],
                            },
                        },
                    ],
                },
            ],
        };
        const rawBody = JSON.stringify(payload);
        const sig = signMetaPayload(rawBody, APP_SECRET);

        const res1 = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': sig },
            body: rawBody,
        });
        assert.strictEqual(res1.status, 200);

        // Replay the exact same webhook
        const res2 = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': sig },
            body: rawBody,
        });
        assert.strictEqual(res2.status, 200);

        await queueService.drain();

        const msgRows = await query(
            `SELECT m.id, m.content, c.customer_id, c.organization_id
             FROM whatsapp_messages m
             JOIN whatsapp_conversations c ON c.id = m.conversation_id
             WHERE m.wa_message_id = 'wamid.phase3_msg_1'`
        );
        assert.strictEqual(msgRows.rows.length, 1, 'Duplicate wamid must only be stored once');
        assert.strictEqual(msgRows.rows[0].content, 'I want AC servicing tomorrow');
        assert.strictEqual(msgRows.rows[0].organization_id, orgId);
        assert.strictEqual(msgRows.rows[0].customer_id, customerId);
    });

    test('POST /api/v1/webhooks/whatsapp updates notification_deliveries status and read_at on status receipt', async () => {
        await query(
            `INSERT INTO notification_deliveries (organization_id, channel, recipient, provider, provider_message_id, status)
             VALUES ($1, 'WHATSAPP', '919811122334', 'whatsapp_cloud', 'wamid.phase3_outbound_1', 'SENT')`,
            [orgId]
        );

        const payload = {
            object: 'whatsapp_business_account',
            entry: [
                {
                    changes: [
                        {
                            value: {
                                metadata: { phone_number_id: phoneNumberId },
                                statuses: [
                                    {
                                        id: 'wamid.phase3_outbound_1',
                                        status: 'read',
                                        recipient_id: '919811122334',
                                        timestamp: '1700000100',
                                    },
                                ],
                            },
                        },
                    ],
                },
            ],
        };
        const rawBody = JSON.stringify(payload);
        const sig = signMetaPayload(rawBody, APP_SECRET);

        const res = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': sig },
            body: rawBody,
        });
        assert.strictEqual(res.status, 200);

        await queueService.drain();

        const delRes = await query(
            `SELECT status, delivered_at, read_at
             FROM notification_deliveries
             WHERE provider_message_id = 'wamid.phase3_outbound_1'`
        );
        assert.strictEqual(delRes.rows.length, 1);
        assert.strictEqual(delRes.rows[0].status, 'READ');
        assert.ok(delRes.rows[0].delivered_at);
        assert.ok(delRes.rows[0].read_at);
    });

    test('POST /api/v1/webhooks/whatsapp handles malformed payloads gracefully and isolates unconnected phone_number_id', async () => {
        const malformedRaw = JSON.stringify({ unexpected: true, entry: [{ changes: [{}] }] });
        const malformedRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signMetaPayload(malformedRaw, APP_SECRET) },
            body: malformedRaw,
        });
        assert.strictEqual(malformedRes.status, 200);

        // Unconnected phone_number_id with spoofed organization_id must be ignored
        const spoofedRaw = JSON.stringify({
            object: 'whatsapp_business_account',
            entry: [{
                changes: [{
                    value: {
                        metadata: { phone_number_id: 'pn_unconnected_999' },
                        messages: [{
                            id: 'wamid.phase3_spoof_1',
                            from: '919811122334',
                            type: 'text',
                            text: { body: 'Hello' },
                            organization_id: orgId,
                        }],
                    },
                }],
            }],
        });
        const spoofedRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signMetaPayload(spoofedRaw, APP_SECRET) },
            body: spoofedRaw,
        });
        assert.strictEqual(spoofedRes.status, 200);
        await queueService.drain();

        const spoofedMsg = await query(`SELECT id FROM whatsapp_messages WHERE wa_message_id = 'wamid.phase3_spoof_1'`);
        assert.strictEqual(spoofedMsg.rows.length, 0);
    });

    test('POST /api/v1/webhooks/whatsapp persists location and media messages with metadata', async () => {
        const mediaLocRaw = JSON.stringify({
            object: 'whatsapp_business_account',
            entry: [{
                changes: [{
                    value: {
                        metadata: { phone_number_id: phoneNumberId },
                        contacts: [{ profile: { name: 'Phase3 Media User' } }],
                        messages: [
                            {
                                id: 'wamid.phase3_loc_1',
                                from: '919811122334',
                                type: 'location',
                                location: { latitude: 23.0225, longitude: 72.5714, name: 'Ahmedabad Office' },
                            },
                            {
                                id: 'wamid.phase3_img_1',
                                from: '919811122334',
                                type: 'image',
                                image: { id: 'media_img_123', mime_type: 'image/jpeg', caption: 'AC unit photo' },
                            },
                        ],
                    },
                }],
            }],
        });
        const res = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signMetaPayload(mediaLocRaw, APP_SECRET) },
            body: mediaLocRaw,
        });
        assert.strictEqual(res.status, 200);
        await queueService.drain();

        const rowsRes = await query(
            `SELECT wa_message_id, message_type, content, metadata
             FROM whatsapp_messages
             WHERE wa_message_id IN ('wamid.phase3_loc_1', 'wamid.phase3_img_1')
             ORDER BY wa_message_id ASC`
        );
        assert.strictEqual(rowsRes.rows.length, 2);
        const imgRow = rowsRes.rows.find((r) => r.wa_message_id === 'wamid.phase3_img_1');
        const locRow = rowsRes.rows.find((r) => r.wa_message_id === 'wamid.phase3_loc_1');
        assert.strictEqual(imgRow.content, 'AC unit photo');
        assert.strictEqual(imgRow.metadata.media.id, 'media_img_123');
        assert.match(locRow.content, /Ahmedabad Office/);
        assert.strictEqual(locRow.metadata.location.latitude, 23.0225);
    });
});
