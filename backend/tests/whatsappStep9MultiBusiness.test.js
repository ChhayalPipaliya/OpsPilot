const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { SAMPLE_BOT_CONFIGS, validateBotConfig } = require('../src/config/whatsappBotDefaults');
const whatsappBotService = require('../src/services/whatsappBotService');

let server;
let baseUrl;

describe('STEP 9 — DYNAMIC MULTI-BUSINESS WHATSAPP BOT', () => {
    let acToken;
    let acOrgId;
    let solarToken;
    let solarOrgId;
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

        const [acRes, solarRes] = await Promise.all([
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'role_owner' }),
            }).then((r) => r.json()),
            fetch(`${baseUrl}/api/v1/auth/demo-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ demoKey: 'solar' }),
            }).then((r) => r.json()),
        ]);

        acToken = acRes.data.accessToken;
        acOrgId = acRes.data.organization.id;
        solarToken = solarRes.data.accessToken;
        solarOrgId = solarRes.data.organization.id;

        await query('DELETE FROM whatsapp_messages WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);

        await fetch(`${baseUrl}/api/v1/whatsapp/connect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acToken}` },
            body: JSON.stringify({ wabaId: 'waba_s9_ac', phoneNumberId: 'pn_s9_ac', accessToken: 'tok_ac' }),
        });
        await fetch(`${baseUrl}/api/v1/whatsapp/connect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${solarToken}` },
            body: JSON.stringify({ wabaId: 'waba_s9_solar', phoneNumberId: 'pn_s9_solar', accessToken: 'tok_solar' }),
        });
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query('DELETE FROM whatsapp_messages WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])', [[acOrgId, solarOrgId]]);
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('Sample configurations exist for all 8 business types and validateBotConfig rejects invalid inputs', () => {
        const expectedKeys = [
            'ac_hvac', 'solar', 'ro_water_purifier', 'cctv_security',
            'appliance_repair', 'plumbing', 'electrical', 'cleaning',
        ];
        for (const k of expectedKeys) {
            assert.ok(SAMPLE_BOT_CONFIGS[k], `Missing sample config for ${k}`);
            assert.strictEqual(validateBotConfig(SAMPLE_BOT_CONFIGS[k]), true);
        }

        assert.throws(() => validateBotConfig({ supportedLanguages: ['fr'] }), /Invalid WhatsApp bot configuration/);
        assert.throws(() => validateBotConfig({ businessHours: { start: '99:00', end: '19:00' } }), /Invalid WhatsApp bot configuration/);
    });

    test('Config versioning increments on update and Org A config changes never affect Org B', async () => {
        const patchRes = await fetch(`${baseUrl}/api/v1/whatsapp/settings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acToken}` },
            body: JSON.stringify({
                botConfig: {
                    ...SAMPLE_BOT_CONFIGS.ac_hvac,
                    greetingMessage: 'Custom AC Greeting v2',
                },
            }),
        }).then((r) => r.json());

        assert.strictEqual(patchRes.success, true);
        assert.strictEqual(patchRes.data.account.botConfig.configVersion, 2);
        assert.strictEqual(patchRes.data.account.botConfig.greetingMessage, 'Custom AC Greeting v2');

        const solarGet = await fetch(`${baseUrl}/api/v1/whatsapp/account`, {
            headers: { Authorization: `Bearer ${solarToken}` },
        }).then((r) => r.json());
        assert.notStrictEqual(solarGet.data.account.botConfig.greetingMessage, 'Custom AC Greeting v2');
        assert.ok(solarGet.data.sampleConfig.bookingPolicy.includes('Solar') || solarGet.data.sampleConfig.greetingMessage.includes('Solar'));
    });

    test('Single reusable bot engine dynamically loads FAQs and service descriptions per organization', async () => {
        // Update Solar org with a solar FAQ
        await fetch(`${baseUrl}/api/v1/whatsapp/settings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${solarToken}` },
            body: JSON.stringify({ botConfig: SAMPLE_BOT_CONFIGS.solar }),
        });

        const acAccRes = await query(`SELECT * FROM organization_whatsapp_accounts WHERE organization_id = $1`, [acOrgId]);
        const solarAccRes = await query(`SELECT * FROM organization_whatsapp_accounts WHERE organization_id = $1`, [solarOrgId]);

        const acConv = await query(
            `INSERT INTO whatsapp_conversations (organization_id, whatsapp_account_id, customer_phone, state)
             VALUES ($1, $2, '919800001111', 'INITIAL') RETURNING *`,
            [acOrgId, acAccRes.rows[0].id]
        );
        const solarConv = await query(
            `INSERT INTO whatsapp_conversations (organization_id, whatsapp_account_id, customer_phone, state)
             VALUES ($1, $2, '919800002222', 'INITIAL') RETURNING *`,
            [solarOrgId, solarAccRes.rows[0].id]
        );

        const acInfo = await whatsappBotService.handleInboundMessage({
            account: acAccRes.rows[0],
            conversation: acConv.rows[0],
            text: 'What services offered?',
            customerPhone: '919800001111',
        });
        assert.match(acInfo.body, /AC/);

        const solarFaq = await whatsappBotService.handleInboundMessage({
            account: solarAccRes.rows[0],
            conversation: solarConv.rows[0],
            text: 'panel cleaning frequency',
            customerPhone: '919800002222',
        });
        assert.match(solarFaq.body, /15–30 days/);
    });
});
