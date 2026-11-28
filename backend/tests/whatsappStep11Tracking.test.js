const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappBotService = require('../src/services/whatsappBotService');
const aiIntentService = require('../src/services/aiIntentService');

describe('STEP 11 — BOOKING STATUS & TECHNICIAN TRACKING VIA WHATSAPP', () => {
    let orgId;
    let orgName;
    let account;
    let customerId;
    let otherCustomerId;
    let techId;
    let jobId;
    let otherJobId;
    let convId;
    let otherConvId;
    let prevDemoMode;

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        const orgRes = await query(`SELECT id, name FROM organizations ORDER BY created_at ASC LIMIT 1`);
        orgId = orgRes.rows[0].id;
        orgName = orgRes.rows[0].name;

        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, status
             ) VALUES ($1, 'waba_s11', 'pn_s11', $2, 'CONNECTED') RETURNING *`,
            [orgId, encryptGatewaySecret('s11_tok')]
        );
        account = accRes.rows[0];

        const c1 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'Step11 Cust A', '+919899900001', 'residential') RETURNING id`,
            [orgId]
        );
        customerId = c1.rows[0].id;

        const c2 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'Step11 Cust B', '+919899900002', 'residential') RETURNING id`,
            [orgId]
        );
        otherCustomerId = c2.rows[0].id;

        const techRes = await query(
            `INSERT INTO technicians (organization_id, name, phone)
             VALUES ($1, 'Ramesh Tech', '+919899900099') RETURNING id`,
            [orgId]
        );
        techId = techRes.rows[0].id;

        const j1 = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, job_number, title, status,
                service_latitude, service_longitude
             ) VALUES ($1, $2, $3, 'JOB-S11-001', 'AC Repair', 'EN_ROUTE', 23.0300, 72.5800) RETURNING id`,
            [orgId, customerId, techId]
        );
        jobId = j1.rows[0].id;

        const j2 = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, job_number, title, status
             ) VALUES ($1, $2, $3, 'JOB-S11-OTHER', 'Other Job', 'EN_ROUTE') RETURNING id`,
            [orgId, otherCustomerId, techId]
        );
        otherJobId = j2.rows[0].id;

        const conv1 = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, state
             ) VALUES ($1, $2, $3, '919899900001', 'INITIAL') RETURNING *`,
            [orgId, account.id, customerId]
        );
        convId = conv1.rows[0].id;

        const conv2 = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, state
             ) VALUES ($1, $2, NULL, '919899900077', 'INITIAL') RETURNING *`,
            [orgId, account.id]
        );
        otherConvId = conv2.rows[0].id;
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query('DELETE FROM job_location_events WHERE job_id = ANY($1::uuid[])', [[jobId, otherJobId]]);
        await query('DELETE FROM jobs WHERE id = ANY($1::uuid[])', [[jobId, otherJobId]]);
        await query('DELETE FROM technicians WHERE id = $1', [techId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM customers WHERE id = ANY($1::uuid[])', [[customerId, otherCustomerId]]);
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('Classifies status and technician arrival questions accurately', () => {
        assert.strictEqual(aiIntentService.classifyRuleBased('Where is my booking?').intent, 'CHECK_STATUS');
        assert.strictEqual(aiIntentService.classifyRuleBased('Is my booking confirmed?').intent, 'CHECK_STATUS');
        assert.strictEqual(aiIntentService.classifyRuleBased('Is my service completed?').intent, 'CHECK_STATUS');
        assert.strictEqual(aiIntentService.classifyRuleBased('Has the technician been assigned?').intent, 'TECHNICIAN_TRACKING');
        assert.strictEqual(aiIntentService.classifyRuleBased('When will the technician arrive?').intent, 'TECHNICIAN_TRACKING');
    });

    test('Unlinked phone number cannot access any booking or technician location', async () => {
        const convRes = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [otherConvId]);
        const reply = await whatsappBotService.handleInboundMessage({
            account,
            conversation: convRes.rows[0],
            text: 'When will the technician arrive?',
            customerPhone: '919899900077',
        });
        assert.ok(!reply.body.includes('JOB-S11-001'));
        assert.ok(!reply.body.includes('JOB-S11-OTHER'));
        assert.match(reply.body, /no active bookings/i);
    });

    test('Missing GPS returns safe fallback; stale GPS is NOT shown as live; fresh GPS shows live location & ETA', async () => {
        const convRes = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);
        const conv = convRes.rows[0];

        // 1. Missing GPS data -> safe fallback
        const noGps = await whatsappBotService.handleInboundMessage({
            account,
            conversation: conv,
            text: 'When will the technician arrive?',
            customerPhone: '919899900001',
        });
        assert.match(noGps.body, /JOB-S11-001/);
        assert.match(noGps.body, /Ramesh Tech/);
        assert.match(noGps.body, /Waiting for location update/i);
        assert.ok(!noGps.body.includes('JOB-S11-OTHER'));

        // 2. Stale GPS (> LOCATION_MAX_AGE_SECONDS) -> must NOT show live location link
        await query(
            `INSERT INTO job_location_events (organization_id, job_id, technician_id, event_type, latitude, longitude, captured_at)
             VALUES ($1, $2, $3, 'EN_ROUTE', 23.0200, 72.5700, NOW() - INTERVAL '30 minutes')`,
            [orgId, jobId, techId]
        );
        const staleGps = await whatsappBotService.handleInboundMessage({
            account,
            conversation: conv,
            text: 'Where is technician?',
            customerPhone: '919899900001',
        });
        assert.match(staleGps.body, /delayed/i);
        assert.ok(!staleGps.body.includes('maps.google.com'));

        // 3. Fresh GPS -> shows live location & ETA
        await query(
            `INSERT INTO job_location_events (organization_id, job_id, technician_id, event_type, latitude, longitude, captured_at)
             VALUES ($1, $2, $3, 'EN_ROUTE', 23.0250, 72.5750, NOW())`,
            [orgId, jobId, techId]
        );
        const liveGps = await whatsappBotService.handleInboundMessage({
            account,
            conversation: conv,
            text: 'When will the technician arrive?',
            customerPhone: '919899900001',
        });
        assert.match(liveGps.body, /maps\.google\.com/);
        assert.match(liveGps.body, /ETA/);
    });
});
