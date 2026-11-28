const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');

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

describe('ROLE-WISE DEMO LOGIN SYSTEM & DATA VERIFICATION', () => {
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

    test('1. role_owner demo login succeeds and accesses /dashboard/summary with rich metrics', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_owner' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'OWNER');
        assert.ok(res.data.data.accessToken);
        tokens.owner = res.data.data.accessToken;

        const summaryRes = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${tokens.owner}` },
        });
        assert.equal(summaryRes.status, 200);
        assert.ok(summaryRes.data.data);
        assert.ok(typeof summaryRes.data.data.todayJobs === 'number');
        assert.ok(summaryRes.data.data.todayJobs > 0, 'Owner dashboard must have jobs today');
    });

    test('2. role_admin demo login succeeds and accesses /dashboard/recent-requests with pending requests', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_admin' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'ADMIN');
        assert.ok(res.data.data.accessToken);
        tokens.admin = res.data.data.accessToken;

        const reqsRes = await apiRequest('/api/v1/dashboard/recent-requests', {
            headers: { Authorization: `Bearer ${tokens.admin}` },
        });
        assert.equal(reqsRes.status, 200);
        assert.ok(Array.isArray(reqsRes.data.data));
        assert.ok(reqsRes.data.data.length > 0, 'Admin must see pending service requests');
    });

    test('3. role_dispatcher demo login succeeds and sees unassigned jobs queue', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_dispatcher' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'DISPATCHER');
        assert.ok(res.data.data.accessToken);
        tokens.dispatcher = res.data.data.accessToken;

        const jobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${tokens.dispatcher}` },
        });
        assert.equal(jobsRes.status, 200);
        const items = jobsRes.data.data.items || jobsRes.data.data;
        assert.ok(Array.isArray(items));
        const unassigned = items.filter((j) => !j.technician_id || j.status === 'NEW');
        assert.ok(unassigned.length > 0, 'Dispatcher must see unassigned/new jobs queue');
    });

    test('4. role_technician demo login succeeds and has >= 1 assigned job today and 1 completed job', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_technician' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'TECHNICIAN');
        assert.ok(res.data.data.accessToken);
        tokens.technician = res.data.data.accessToken;

        const todayJobsRes = await apiRequest('/api/v1/technician/jobs?tab=today', {
            headers: { Authorization: `Bearer ${tokens.technician}` },
        });
        assert.equal(todayJobsRes.status, 200);
        const todayJobs = todayJobsRes.data.data.jobs || todayJobsRes.data.data;
        assert.ok(Array.isArray(todayJobs));
        assert.ok(todayJobs.length >= 1, 'Technician must have at least 1 job assigned today');

        const completedJobsRes = await apiRequest('/api/v1/technician/jobs?tab=completed', {
            headers: { Authorization: `Bearer ${tokens.technician}` },
        });
        assert.equal(completedJobsRes.status, 200);
        const completedJobs = completedJobsRes.data.data.jobs || completedJobsRes.data.data;
        assert.ok(Array.isArray(completedJobs));
        assert.ok(completedJobs.length >= 1, 'Technician must have at least 1 completed job for ratings');
    });

    test('5. role_platform_admin demo login succeeds and accesses /platform/summary', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_platform_admin' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'PLATFORM_ADMIN');
        assert.ok(res.data.data.accessToken);
        tokens.platformAdmin = res.data.data.accessToken;

        const summaryRes = await apiRequest('/api/v1/platform/summary', {
            headers: { Authorization: `Bearer ${tokens.platformAdmin}` },
        });
        assert.equal(summaryRes.status, 200);
        assert.ok(summaryRes.data.data);
    });

    test('6. role_customer demo login succeeds and has completed job with rate flow ready', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_customer' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.ok(res.data.data.accessToken);
        tokens.customer = res.data.data.accessToken;

        const jobsRes = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${tokens.customer}` },
        });
        assert.equal(jobsRes.status, 200);
        const items = jobsRes.data.data.items || jobsRes.data.data;
        assert.ok(Array.isArray(items));
        const completed = items.filter((j) => j.status === 'COMPLETED');
        assert.ok(completed.length >= 1, 'Customer must have at least 1 completed job to test ratings');
    });

    test('7. role_global_customer demo login is rejected (Global Customer removed from platform)', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'role_global_customer' },
        });

        assert.equal(res.status, 400);
        assert.equal(res.data.success, false);
    });

    test('8. RBAC and Permission boundaries between roles', async () => {
        const techPlat = await apiRequest('/api/v1/platform/summary', {
            headers: { Authorization: `Bearer ${tokens.technician}` },
        });
        assert.ok(techPlat.status === 401 || techPlat.status === 403);

        const custDash = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${tokens.customer}` },
        });
        assert.equal(custDash.status, 403);

        const platDash = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${tokens.platformAdmin}` },
        });
        assert.equal(platDash.status, 403);
    });

    test('9. All 8 Business demo options authenticate their respective business organizations', async () => {
        const expectedBusinesses = [
            { key: 'ac_hvac', slug: 'apex-cooling-services', type: 'ac_hvac' },
            { key: 'solar', slug: 'sunpeak-solar-services', type: 'solar' },
            { key: 'ro_water_purifier', slug: 'pureflow-water-solutions', type: 'ro_water_purifier' },
            { key: 'cctv_security', slug: 'securevision-systems', type: 'cctv_security' },
            { key: 'appliance_repair', slug: 'homefix-appliance-care', type: 'appliance_repair' },
            { key: 'plumbing', slug: 'aquafix-plumbing-services', type: 'plumbing' },
            { key: 'electrical', slug: 'voltedge-electrical-services', type: 'electrical' },
            { key: 'cleaning', slug: 'sparkpro-cleaning-services', type: 'cleaning' },
        ];

        for (const biz of expectedBusinesses) {
            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: biz.key },
            });
            assert.equal(res.status, 200, `Demo login for business ${biz.key} must return 200`);
            assert.equal(res.data.success, true);
            assert.equal(res.data.data.user.role, 'OWNER');
            assert.equal(res.data.data.organization.slug, biz.slug);
            assert.equal(res.data.data.organization.businessType, biz.type);
        }
    });

    test('10. All 8 Customer demo options authenticate their respective customer portal accounts', async () => {
        const expectedCustomers = [
            { key: 'customer_ac_hvac', slug: 'apex-cooling-services' },
            { key: 'customer_solar', slug: 'sunpeak-solar-services' },
            { key: 'customer_ro_water_purifier', slug: 'pureflow-water-solutions' },
            { key: 'customer_cctv_security', slug: 'securevision-systems' },
            { key: 'customer_appliance_repair', slug: 'homefix-appliance-care' },
            { key: 'customer_plumbing', slug: 'aquafix-plumbing-services' },
            { key: 'customer_electrical', slug: 'voltedge-electrical-services' },
            { key: 'customer_cleaning', slug: 'sparkpro-cleaning-services' },
        ];

        for (const cust of expectedCustomers) {
            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: cust.key },
            });
            assert.equal(res.status, 200, `Demo login for customer ${cust.key} must return 200`);
            assert.equal(res.data.success, true);
            assert.equal(res.data.data.user.role, 'CUSTOMER');
            assert.equal(res.data.data.organization.slug, cust.slug);
        }
    });

    test('11. Roles tab uses consistent demo account mappings under the flagship AC/HVAC business', async () => {
        const roleMappings = [
            { key: 'role_owner', expectedRole: 'OWNER', expectedOrg: 'apex-cooling-services', expectedEmail: 'demo@opspilot.local' },
            { key: 'role_admin', expectedRole: 'ADMIN', expectedOrg: 'apex-cooling-services', expectedEmail: 'admin.ac@opspilot.local' },
            { key: 'role_dispatcher', expectedRole: 'DISPATCHER', expectedOrg: 'apex-cooling-services', expectedEmail: 'dispatcher.ac@opspilot.local' },
            { key: 'role_technician', expectedRole: 'TECHNICIAN', expectedOrg: 'apex-cooling-services', expectedEmail: 'rajesh.tech@opspilot.local' },
            { key: 'role_customer', expectedRole: 'CUSTOMER', expectedOrg: 'apex-cooling-services', expectedEmail: 'rajesh.patel@gmail.com' },
        ];

        for (const mapping of roleMappings) {
            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: mapping.key },
            });
            assert.equal(res.status, 200);
            assert.equal(res.data.data.user.role, mapping.expectedRole);
            assert.equal(res.data.data.user.email, mapping.expectedEmail);
            assert.equal(res.data.data.organization.slug, mapping.expectedOrg);
        }
    });

    test('12. Failed logins and invalid demo keys return visible error feedback and block access', async () => {
        const resInvalid = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'invalid_role_key_xyz' },
        });
        assert.equal(resInvalid.status, 400);
        assert.equal(resInvalid.data.success, false);
        assert.ok(resInvalid.data.message.includes('Validation failed'));
        assert.ok(resInvalid.data.errors?.demoKey?.includes('unsupported demo key') || resInvalid.data.errors?._error?.includes('unsupported'));

        const resEmpty = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: {},
        });
        assert.equal(resEmpty.status, 400);
        assert.equal(resEmpty.data.success, false);
    });
});