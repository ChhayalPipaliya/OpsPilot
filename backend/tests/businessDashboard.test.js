const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { closeDbPool } = require('../src/config/db');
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

describe('STEP 2 — BUSINESS-WISE DYNAMIC DASHBOARD API & TENANT ISOLATION', () => {
    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });
    });

    after(async () => {
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    const BUSINESS_KEYS = [
        'ac_hvac',
        'solar',
        'ro_water_purifier',
        'cctv_security',
        'appliance_repair',
        'plumbing',
        'electrical',
        'cleaning',
    ];

    const orgIds = {};

    for (const key of BUSINESS_KEYS) {
        test(`Business Demo "${key}" returns server-verified businessType and scoped metrics`, async () => {
            const loginRes = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: key },
            });
            assert.strictEqual(loginRes.status, 200);
            const token = loginRes.data.data.accessToken;
            const expectedOrgId = loginRes.data.data.organization.id;
            orgIds[key] = expectedOrgId;

            const sumRes = await apiRequest('/api/v1/dashboard/summary?range=30d', {
                headers: { Authorization: `Bearer ${token}` },
            });
            assert.strictEqual(sumRes.status, 200);
            const payload = sumRes.data.data;

            assert.strictEqual(payload.businessType, key);
            assert.strictEqual(payload.organizationId, expectedOrgId);
            assert.ok(payload.organizationName);
            assert.ok(payload.commonMetrics);
            assert.ok(payload.businessMetrics);
            assert.ok(payload.charts);
            assert.ok(Array.isArray(payload.recentActivities));
            assert.ok(Array.isArray(payload.availableModules));
            assert.ok(payload.availableModules.includes('dashboard'));
        });
    }

    test('All 8 business demo organizations are isolated with distinct organizationIds', () => {
        const uniqueIds = new Set(Object.values(orgIds));
        assert.strictEqual(uniqueIds.size, 8);
    });

    test('Role-based authorization blocks CUSTOMER and TECHNICIAN from /api/v1/dashboard/summary', async () => {
        const custLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_customer' },
        });
        assert.strictEqual(custLogin.status, 200);
        const custDash = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${custLogin.data.data.accessToken}` },
        });
        assert.strictEqual(custDash.status, 403);

        const techLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_technician' },
        });
        assert.strictEqual(techLogin.status, 200);
        const techDash = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${techLogin.data.data.accessToken}` },
        });
        assert.strictEqual(techDash.status, 403);
    });

    test('Unauthenticated access to /api/v1/dashboard/summary returns 401', async () => {
        const res = await apiRequest('/api/v1/dashboard/summary');
        assert.strictEqual(res.status, 401);
    });

    test('STEP 3 RBAC: OWNER cannot access PLATFORM_ADMIN routes (403)', async () => {
        const ownerLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_owner' },
        });
        assert.strictEqual(ownerLogin.status, 200);
        const platRes = await apiRequest('/api/v1/platform/summary', {
            headers: { Authorization: `Bearer ${ownerLogin.data.data.accessToken}` },
        });
        assert.strictEqual(platRes.status, 403);
    });

    test('STEP 3 RBAC: ADMIN cannot mutate OWNER-only subscription plans (403)', async () => {
        const adminLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_admin' },
        });
        assert.strictEqual(adminLogin.status, 200);
        const subRes = await apiRequest('/api/v1/subscriptions/change-plan', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminLogin.data.data.accessToken}` },
            body: { planKey: 'growth', billingInterval: 'monthly' },
        });
        assert.strictEqual(subRes.status, 403);
    });

    test('STEP 3 RBAC: DISPATCHER cannot access restricted financial reconciliation or revenue totals', async () => {
        const dispLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_dispatcher' },
        });
        assert.strictEqual(dispLogin.status, 200);
        const token = dispLogin.data.data.accessToken;

        const reconRes = await apiRequest('/api/v1/payments/reconciliation/summary', {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert.strictEqual(reconRes.status, 403);

        const dashRes = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert.strictEqual(dashRes.status, 200);
        assert.strictEqual(dashRes.data.data.totalRevenue, undefined);
        assert.strictEqual(dashRes.data.data.pendingPayments, undefined);
        assert.deepStrictEqual(dashRes.data.data.charts.monthlyRevenue, []);
        assert.ok(dashRes.data.data.dispatchMetrics);
    });
});
