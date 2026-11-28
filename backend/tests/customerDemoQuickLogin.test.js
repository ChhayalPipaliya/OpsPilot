const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const env = require('../src/config/env');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        return { status: response.status, headers: response.headers, data };
    } else {
        const text = await response.text().catch(() => '');
        return { status: response.status, headers: response.headers, text };
    }
}

describe('STEP 6A — CUSTOMER DEMO QUICK LOGIN', () => {
    let tokens = {};

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('1. customer_ac_hvac demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_ac_hvac' },
        });

        assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'ac_hvac');
        assert.ok(res.data.data.accessToken);
        const setCookieHeader = res.headers.get('set-cookie') || '';
        assert.ok(setCookieHeader.includes('opspilot_refresh_token'));

        tokens.ac_hvac = res.data.data.accessToken;
        tokens.ac_hvac_user = res.data.data.user;
    });

    test('2. customer_solar demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_solar' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'solar');
        assert.ok(res.data.data.accessToken);

        tokens.solar = res.data.data.accessToken;
        tokens.solar_user = res.data.data.user;
    });

    test('3. customer_ro_water_purifier demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_ro_water_purifier' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'ro_water_purifier');
        assert.ok(res.data.data.accessToken);

        tokens.ro = res.data.data.accessToken;
    });

    test('4. customer_cctv_security demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_cctv_security' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'cctv_security');
        assert.ok(res.data.data.accessToken);

        tokens.cctv = res.data.data.accessToken;
    });

    test('5. customer_appliance_repair demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_appliance_repair' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'appliance_repair');
        assert.ok(res.data.data.accessToken);

        tokens.appliance = res.data.data.accessToken;
    });

    test('6. customer_plumbing demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_plumbing' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'plumbing');
        assert.ok(res.data.data.accessToken);

        tokens.plumbing = res.data.data.accessToken;
    });

    test('7. customer_electrical demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_electrical' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'electrical');
        assert.ok(res.data.data.accessToken);

        tokens.electrical = res.data.data.accessToken;
    });

    test('8. customer_cleaning demo login succeeds with CUSTOMER role and valid org', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_cleaning' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.is_demo_account, true);
        assert.ok(res.data.data.user.organizationId);
        assert.ok(res.data.data.user.customerId);
        assert.equal(res.data.data.organization.businessType, 'cleaning');
        assert.ok(res.data.data.accessToken);

        tokens.cleaning = res.data.data.accessToken;
    });

    test('9. invalid customer demoKey is rejected with 400', async () => {
        const res1 = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_invalid_trade' },
        });
        assert.equal(res1.status, 400);
        assert.equal(res1.data.success, false);

        const res2 = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_hacking_attempt' },
        });
        assert.equal(res2.status, 400);
    });

    test('10. demo quick login disabled rejects customer demo login with 403', async () => {
        const originalEnabled = env.DEMO_QUICK_LOGIN_ENABLED;
        try {
            env.DEMO_QUICK_LOGIN_ENABLED = false;

            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: 'customer_ac_hvac' },
            });

            assert.equal(res.status, 403);
            assert.equal(res.data.success, false);
        } finally {
            env.DEMO_QUICK_LOGIN_ENABLED = originalEnabled;
        }
    });

    test('11. normal email/password login remains unaffected', async () => {
        const testEmail = `normal_${Date.now()}@testcorp.com`;
        const regRes = await apiRequest('/api/v1/auth/register', {
            method: 'POST',
            body: {
                ownerName: 'Normal Test User',
                businessName: 'Normal Test HVAC Corp',
                email: testEmail,
                phone: '+91 98765 00112',
                businessType: 'ac_hvac',
                password: 'Password123!',
                confirmPassword: 'Password123!',
            },
        });
        assert.equal(regRes.status, 201, `Register failed: ${JSON.stringify(regRes.data)}`);

        const res = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: testEmail,
                password: 'Password123!',
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'OWNER');
    });

    test('12. customer cannot access another demo organization\'s customer data', async () => {
        const acQuotesRes = await apiRequest('/api/v1/customer/quotations', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(acQuotesRes.status, 200);
        const acQuoteId = acQuotesRes.data.data.items?.[0]?.id;
        assert.ok(acQuoteId, 'AC customer must have seeded quotation');

        const crossAccessRes = await apiRequest(`/api/v1/customer/quotations/${acQuoteId}`, {
            headers: { Authorization: `Bearer ${tokens.solar}` },
        });
        assert.equal(crossAccessRes.status, 404, 'Cross-tenant customer quotation access must return 404');
    });

    test('13. customer cannot access staff routes (/api/v1/jobs, /api/v1/quotations)', async () => {
        const jobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(jobsRes.status, 403, 'Customer role must be denied access to staff jobs route');

        const quotesRes = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(quotesRes.status, 403, 'Customer role must be denied access to staff quotations route');
    });

    test('14. customer cannot access platform admin routes', async () => {
        const platformRes = await apiRequest('/api/v1/platform/organizations', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(platformRes.status, 403, 'Customer role must be denied access to platform admin');
    });

    test('15. demo customer does not receive OWNER/ADMIN/TECHNICIAN permissions', async () => {
        const createJobRes = await apiRequest('/api/v1/jobs', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
            body: {
                title: 'Hacked Job',
                customerId: tokens.ac_hvac_user.customerId,
            },
        });
        assert.equal(createJobRes.status, 403, 'Customer cannot create staff jobs');

        const createQuoteRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
            body: {
                customerId: tokens.ac_hvac_user.customerId,
                title: 'Hacked Quotation',
            },
        });
        assert.equal(createQuoteRes.status, 403, 'Customer cannot create staff quotations');

        const meRes = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(meRes.status, 200, 'Customer can access own customer me');
        assert.equal(meRes.data.success, true);
        assert.equal(meRes.data.data.customer.role, 'CUSTOMER');

        const custJobsRes = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${tokens.ac_hvac}` },
        });
        assert.equal(custJobsRes.status, 200, 'Customer can access own customer jobs');
        assert.equal(custJobsRes.data.success, true);
    });
});