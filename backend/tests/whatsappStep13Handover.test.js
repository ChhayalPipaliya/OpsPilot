const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappBotService = require('../src/services/whatsappBotService');

let server;
let baseUrl;

describe('STEP 13 — WHATSAPP HUMAN SUPPORT HANDOVER, CONCURRENCY & OWNERSHIP', () => {
    let orgId;
    let ownerToken;
    let adminToken;
    let dispatcherToken;
    let otherOrgToken;
    let account;
    let convId;
    let prevDemoMode;

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });

        const [ownerRes, adminRes, dispRes, otherRes] = await Promise.all([
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'role_owner' }),
            }).then((r) => r.json()),
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'role_admin' }),
            }).then((r) => r.json()),
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'role_dispatcher' }),
            }).then((r) => r.json()),
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'solar' }),
            }).then((r) => r.json()),
        ]);

        ownerToken = ownerRes.data.accessToken;
        adminToken = adminRes.data.accessToken;
        dispatcherToken = dispRes.data.accessToken;
        otherOrgToken = otherRes.data.accessToken;
        orgId = ownerRes.data.organization.id;

        await query('DELETE FROM whatsapp_handovers WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, status
             ) VALUES ($1, 'waba_s13', 'pn_s13', $2, 'CONNECTED') RETURNING *`,
            [orgId, encryptGatewaySecret('s13_tok')]
        );
        account = accRes.rows[0];

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_phone, state
             ) VALUES ($1, $2, '919855511223', 'INITIAL') RETURNING *`,
            [orgId, account.id]
        );
        convId = convRes.rows[0].id;
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query('DELETE FROM whatsapp_handovers WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('Handover pauses AI concurrently, tracks assignment/response/resolution timestamps, and prevents multi-agent conflict', async () => {
        const convRes = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);

        // 1. Customer requests human support -> creates OPEN handover
        await whatsappBotService.handleInboundMessage({
            account,
            conversation: convRes.rows[0],
            text: 'I want to talk to human support',
            customerPhone: '919855511223',
        });

        let handover = await query(`SELECT * FROM whatsapp_handovers WHERE conversation_id = $1 ORDER BY requested_at DESC LIMIT 1`, [convId]);
        assert.strictEqual(handover.rows[0].status, 'OPEN');
        assert.ok(handover.rows[0].requested_at);

        // 2. Concurrent customer messages while in HUMAN_HANDOVER must NOT trigger AI replies
        const concurrentReplies = await Promise.all([
            whatsappBotService.handleInboundMessage({ account, conversation: convRes.rows[0], text: 'Hello?', customerPhone: '919855511223' }),
            whatsappBotService.handleInboundMessage({ account, conversation: convRes.rows[0], text: 'Book AC repair', customerPhone: '919855511223' }),
        ]);
        for (const r of concurrentReplies) {
            assert.strictEqual(r.handled, false);
            assert.strictEqual(r.reason, 'HUMAN_HANDOVER_ACTIVE');
        }

        // 3. Agent 1 (Admin) replies -> claims ownership & sets assigned_at + first_response_at
        const reply1 = await fetch(`${baseUrl}/api/v1/whatsapp/conversations/${convId}/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ message: 'Hi, Admin Agent here helping you.' }),
        });
        assert.strictEqual(reply1.status, 200);

        handover = await query(`SELECT * FROM whatsapp_handovers WHERE conversation_id = $1 ORDER BY requested_at DESC LIMIT 1`, [convId]);
        assert.ok(handover.rows[0].assigned_at);
        assert.ok(handover.rows[0].first_response_at);

        // 4. Agent 2 (Dispatcher) trying to reply to conversation owned by Agent 1 gets 409 Conflict
        const reply2 = await fetch(`${baseUrl}/api/v1/whatsapp/conversations/${convId}/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dispatcherToken}` },
            body: JSON.stringify({ message: 'Conflicting reply' }),
        });
        assert.strictEqual(reply2.status, 409);

        // 5. Dispatcher (not owner of conversation) cannot resolve it -> 403
        const dispResolve = await fetch(`${baseUrl}/api/v1/whatsapp/conversations/${convId}/resolve`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${dispatcherToken}` },
        });
        assert.strictEqual(dispResolve.status, 403);

        // 6. Cross-org owner cannot access or resolve -> 404
        const otherResolve = await fetch(`${baseUrl}/api/v1/whatsapp/conversations/${convId}/resolve`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${otherOrgToken}` },
        });
        assert.strictEqual(otherResolve.status, 404);

        // 7. Assigned Agent (or Owner) resolves -> sets resolved_at, clears assigned_user_id, resumes automation
        const okResolve = await fetch(`${baseUrl}/api/v1/whatsapp/conversations/${convId}/resolve`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.strictEqual(okResolve.status, 200);
        const resolvedData = await okResolve.json();
        assert.strictEqual(resolvedData.data.conversation.state, 'IDLE');
        assert.strictEqual(resolvedData.data.conversation.assigned_user_id, null);

        handover = await query(`SELECT * FROM whatsapp_handovers WHERE conversation_id = $1 ORDER BY requested_at DESC LIMIT 1`, [convId]);
        assert.strictEqual(handover.rows[0].status, 'RESOLVED');
        assert.ok(handover.rows[0].resolved_at);

        // 8. Automation works again after resolution
        const freshConv = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);
        const botResumed = await whatsappBotService.handleInboundMessage({
            account,
            conversation: freshConv.rows[0],
            text: 'Hello',
            customerPhone: '919855511223',
        });
        assert.strictEqual(botResumed.status, 'SENT');
    });
});
