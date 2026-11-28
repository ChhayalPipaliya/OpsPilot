const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    return { status: response.status, data };
}

describe('PHASE 2 — PER-ORG WHATSAPP CONNECTION, ENCRYPTION & RBAC', () => {
    let ownerToken;
    let adminToken;
    let dispatcherToken;
    let customerToken;
    let solarOwnerToken;
    let ownerOrgId;
    let solarOrgId;
    let originalFetch;

    before(async () => {
        originalFetch = global.fetch;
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

        const [ownerRes, adminRes, dispRes, custRes, solarRes] = await Promise.all([
            apiRequest('/api/v1/auth/demo-login', { method: 'POST', body: { demoKey: 'role_owner' } }),
            apiRequest('/api/v1/auth/demo-login', { method: 'POST', body: { demoKey: 'role_admin' } }),
            apiRequest('/api/v1/auth/demo-login', { method: 'POST', body: { demoKey: 'role_dispatcher' } }),
            apiRequest('/api/v1/auth/demo-login', { method: 'POST', body: { demoKey: 'role_customer' } }),
            apiRequest('/api/v1/auth/demo-login', { method: 'POST', body: { demoKey: 'solar' } }),
        ]);

        ownerToken = ownerRes.data.data.accessToken;
        ownerOrgId = ownerRes.data.data.organization.id;
        adminToken = adminRes.data.data.accessToken;
        dispatcherToken = dispRes.data.data.accessToken;
        customerToken = custRes.data.data.accessToken;
        solarOwnerToken = solarRes.data.data.accessToken;
        solarOrgId = solarRes.data.data.organization.id;

        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])', [[ownerOrgId, solarOrgId]]);
    });

    after(async () => {
        global.fetch = originalFetch;
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])', [[ownerOrgId, solarOrgId]]);
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('GET /api/v1/whatsapp/account returns disconnected state before setup and blocks CUSTOMER', async () => {
        const custRes = await apiRequest('/api/v1/whatsapp/account', {
            headers: { Authorization: `Bearer ${customerToken}` },
        });
        assert.strictEqual(custRes.status, 403);

        const res = await apiRequest('/api/v1/whatsapp/account', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.connected, false);
        assert.strictEqual(res.data.data.account, null);
    });

    test('POST /api/v1/whatsapp/connect allows OWNER only, encrypts token, and never leaks token in GET', async () => {
        const adminAttempt = await apiRequest('/api/v1/whatsapp/connect', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { wabaId: 'waba_1', phoneNumberId: 'pn_101', accessToken: 'raw_secret_token_123' },
        });
        assert.strictEqual(adminAttempt.status, 403);

        const ownerAttempt = await apiRequest('/api/v1/whatsapp/connect', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: {
                wabaId: 'waba_ac_001',
                phoneNumberId: 'pn_ac_001',
                accessToken: 'raw_secret_token_123',
                displayPhoneNumber: '+91 98200 12345',
                verifiedName: 'Apex Cooling Official',
            },
        });
        assert.strictEqual(ownerAttempt.status, 200);
        assert.strictEqual(ownerAttempt.data.data.account.phoneNumberId, 'pn_ac_001');
        assert.strictEqual(ownerAttempt.data.data.account.hasToken, true);
        assert.strictEqual(ownerAttempt.data.data.account.encrypted_access_token, undefined);
        assert.strictEqual(ownerAttempt.data.data.account.accessToken, undefined);

        const dbRes = await query(
            'SELECT encrypted_access_token FROM organization_whatsapp_accounts WHERE organization_id = $1',
            [ownerOrgId]
        );
        assert.ok(dbRes.rows[0].encrypted_access_token.startsWith('v1:'));
        assert.ok(!dbRes.rows[0].encrypted_access_token.includes('raw_secret_token_123'));
    });

    test('Prevents another organization from connecting the same phoneNumberId (409 Conflict)', async () => {
        const conflictRes = await apiRequest('/api/v1/whatsapp/connect', {
            method: 'POST',
            headers: { Authorization: `Bearer ${solarOwnerToken}` },
            body: {
                wabaId: 'waba_solar_999',
                phoneNumberId: 'pn_ac_001',
                accessToken: 'another_token_999',
            },
        });
        assert.strictEqual(conflictRes.status, 409);
    });

    test('PATCH /api/v1/whatsapp/settings allows OWNER/ADMIN and rejects DISPATCHER', async () => {
        const dispRes = await apiRequest('/api/v1/whatsapp/settings', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${dispatcherToken}` },
            body: { aiEnabled: false },
        });
        assert.strictEqual(dispRes.status, 403);

        const adminRes = await apiRequest('/api/v1/whatsapp/settings', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: {
                aiEnabled: false,
                botConfig: { greetingMessage: 'Namaste! Welcome to Apex Cooling.' },
            },
        });
        assert.strictEqual(adminRes.status, 200);
        assert.strictEqual(adminRes.data.data.account.aiEnabled, false);
        assert.strictEqual(adminRes.data.data.account.botConfig.greetingMessage, 'Namaste! Welcome to Apex Cooling.');
    });

    test('POST /api/v1/whatsapp/embedded-signup exchanges Meta code and connects org', async () => {
        const prevAppId = env.WHATSAPP.META_APP_ID;
        const prevAppSecret = env.WHATSAPP.META_APP_SECRET;
        env.WHATSAPP.META_APP_ID = 'meta_app_test';
        env.WHATSAPP.META_APP_SECRET = 'meta_secret_test';

        global.fetch = async (url, opts) => {
            if (String(url).includes('/oauth/access_token')) {
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({ access_token: 'meta_exchanged_token_xyz' }),
                };
            }
            return originalFetch(url, opts);
        };

        try {
            const res = await apiRequest('/api/v1/whatsapp/embedded-signup', {
                method: 'POST',
                headers: { Authorization: `Bearer ${solarOwnerToken}` },
                body: {
                    code: 'meta_auth_code_123',
                    wabaId: 'waba_solar_001',
                    phoneNumberId: 'pn_solar_001',
                    displayPhoneNumber: '+91 98200 54321',
                    verifiedName: 'SunPeak Solar',
                },
            });
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.data.data.account.phoneNumberId, 'pn_solar_001');
            assert.strictEqual(res.data.data.account.hasToken, true);
        } finally {
            env.WHATSAPP.META_APP_ID = prevAppId;
            env.WHATSAPP.META_APP_SECRET = prevAppSecret;
            global.fetch = originalFetch;
        }
    });

    test('GET /account returns telemetry & isolates orgs; POST /test-message allows OWNER/ADMIN and rejects DISPATCHER', async () => {
        const ownerGet = await apiRequest('/api/v1/whatsapp/account', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.strictEqual(ownerGet.status, 200);
        assert.strictEqual(ownerGet.data.data.account.phoneNumberId, 'pn_ac_001');
        assert.ok(ownerGet.data.data.telemetry);
        assert.ok(ownerGet.data.data.metaConfig);

        const solarGet = await apiRequest('/api/v1/whatsapp/account', {
            headers: { Authorization: `Bearer ${solarOwnerToken}` },
        });
        assert.strictEqual(solarGet.status, 200);
        assert.strictEqual(solarGet.data.data.account.phoneNumberId, 'pn_solar_001');

        const dispTest = await apiRequest('/api/v1/whatsapp/test-message', {
            method: 'POST',
            headers: { Authorization: `Bearer ${dispatcherToken}` },
            body: { to: '+919800011223', message: 'Denied' },
        });
        assert.strictEqual(dispTest.status, 403);

        const adminTest = await apiRequest('/api/v1/whatsapp/test-message', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { to: '+919800011223', message: 'Hello test' },
        });
        assert.strictEqual(adminTest.status, 200);
        assert.strictEqual(adminTest.data.data.status, 'SENT');
    });

    test('DELETE /api/v1/whatsapp/account disconnects for OWNER and rejects ADMIN', async () => {
        const adminDel = await apiRequest('/api/v1/whatsapp/account', {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.strictEqual(adminDel.status, 403);

        const ownerDel = await apiRequest('/api/v1/whatsapp/account', {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.strictEqual(ownerDel.status, 200);
        assert.strictEqual(ownerDel.data.data.disconnected, true);

        const getAfter = await apiRequest('/api/v1/whatsapp/account', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.strictEqual(getAfter.status, 200);
        assert.strictEqual(getAfter.data.data.connected, false);
    });
});
