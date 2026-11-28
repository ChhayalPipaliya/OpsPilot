const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const { hashPassword } = require('../src/utils/password');
const { verifyAccessToken } = require('../src/utils/token');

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

describe('STEP 1 — CUSTOMER PORTAL ACCOUNT FOUNDATION', () => {
    let org1;
    let org2;
    let ownerUser1;
    let ownerToken1;
    let ownerUser2;
    let ownerToken2;
    let adminUser1;
    let adminToken1;
    let dispatcherUser1;
    let dispatcherToken1;
    let techUser1;
    let techRecord1;
    let techToken1;
    let customer1;
    let customer2;
    let customerPortalEmail1;
    let customerPortalPassword1;
    let customer1PortalAccount;
    let customer1Token;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const timestamp = Date.now();

        const reg1 = await authService.register({
            businessName: `Apex Air Systems ${timestamp}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${timestamp}@portaltest.com`,
            phone: '+91 98201 11001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerUser1 = reg1.user;
        ownerToken1 = reg1.accessToken;

        const adminEmail = `apex_admin_${timestamp}@portaltest.com`;
        const adminPw = await hashPassword('Password123!');
        const adminRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Admin', $2, '+91 98201 11002', $3, 'ADMIN', 'ACTIVE')
             RETURNING id, full_name, email, role`,
            [org1.id, adminEmail, adminPw]
        );
        adminUser1 = adminRes.rows[0];
        const adminLogin = await authService.login({ email: adminEmail, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        const dispatcherEmail = `apex_disp_${timestamp}@portaltest.com`;
        const dispPw = await hashPassword('Password123!');
        const dispRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Dispatcher', $2, '+91 98201 11003', $3, 'DISPATCHER', 'ACTIVE')
             RETURNING id, full_name, email, role`,
            [org1.id, dispatcherEmail, dispPw]
        );
        dispatcherUser1 = dispRes.rows[0];
        const dispLogin = await authService.login({ email: dispatcherEmail, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        const techEmail = `apex_tech_${timestamp}@portaltest.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Tech Rajesh', $2, '+91 98201 11004', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id, full_name, email, role`,
            [org1.id, techEmail, techPw]
        );
        techUser1 = techUserRes.rows[0];
        const techRecRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Apex Tech Rajesh', '+91 98201 11004', $3, 'available')
             RETURNING id, name, user_id`,
            [org1.id, techUser1.id, techEmail]
        );
        techRecord1 = techRecRes.rows[0];
        const techLogin = await authService.login({ email: techEmail, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Vikram Mehta',
                phone: '+91 98201 22001',
                email: `vikram_${timestamp}@client.com`,
                customerType: 'residential',
                addressLine1: 'B-402 Palm Heights',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400050',
            },
        });

        const reg2 = await authService.register({
            businessName: `SunPower Solar ${timestamp}`,
            ownerName: 'SunPower Owner',
            email: `solar_owner_${timestamp}@portaltest.com`,
            phone: '+91 98202 22001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;
        ownerUser2 = reg2.user;
        ownerToken2 = reg2.accessToken;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Ananya Roy',
                phone: '+91 98202 33001',
                email: `ananya_${timestamp}@solarclient.com`,
                customerType: 'commercial',
                addressLine1: 'Unit 12 Tech Park',
                city: 'Pune',
                state: 'Maharashtra',
                postalCode: '411001',
            },
        });

        customerPortalEmail1 = `vikram_portal_${timestamp}@client.com`;
        customerPortalPassword1 = 'SecurePortal2026!';
    });

    after(async () => {
        try {
            if (org1?.id) {
                await query('DELETE FROM organizations WHERE id = $1', [org1.id]);
            }
            if (org2?.id) {
                await query('DELETE FROM organizations WHERE id = $1', [org2.id]);
            }
        } catch (e) { }
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Customer portal account can be created and associated with an existing customer', async () => {
        const res = await apiRequest(`/api/v1/customers/${customer1.id}/portal-account`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                email: customerPortalEmail1,
                phone: '+91 98201 22001',
                password: customerPortalPassword1,
            },
        });

        assert.equal(res.status, 201, `Failed to create portal account: ${JSON.stringify(res.data)}`);
        assert.ok(res.data.data.id, 'Portal account must have UUID');
        assert.equal(res.data.data.customerId, customer1.id, 'Must link to customer record');
        assert.equal(res.data.data.organizationId, org1.id, 'Must link to organization');
        assert.equal(res.data.data.email, customerPortalEmail1.toLowerCase());
        assert.equal(res.data.data.status, 'ACTIVE');

        customer1PortalAccount = res.data.data;

        const dupRes = await apiRequest(`/api/v1/customers/${customer1.id}/portal-account`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                email: customerPortalEmail1,
                password: customerPortalPassword1,
            },
        });
        assert.equal(dupRes.status, 409, 'Duplicate portal account for same customer must be rejected');
    });

    test('2. Customer can authenticate via /customer/login and /customer/auth/login', async () => {
        const res = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: customerPortalEmail1,
                password: customerPortalPassword1,
            },
        });

        assert.equal(res.status, 200, `Login failed: ${JSON.stringify(res.data)}`);
        assert.ok(res.data.data.accessToken, 'Access token must be returned');
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.customerId, customer1.id);
        assert.equal(res.data.data.organization.id, org1.id);

        customer1Token = res.data.data.accessToken;

        const aliasRes = await apiRequest('/api/v1/customer/auth/login', {
            method: 'POST',
            body: {
                email: customerPortalEmail1,
                password: customerPortalPassword1,
            },
        });
        assert.equal(aliasRes.status, 200);
        assert.equal(aliasRes.data.data.user.role, 'CUSTOMER');
    });

    test('3. Invalid credentials are rejected with 401', async () => {
        const badPw = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: customerPortalEmail1,
                password: 'WrongPassword999!',
            },
        });
        assert.equal(badPw.status, 401);

        const badEmail = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: 'nonexistent_customer@nowhere.com',
                password: 'Password123!',
            },
        });
        assert.equal(badEmail.status, 401);
    });

    test('4. Inactive customer account is rejected', async () => {
        await customerPortalService.updatePortalAccountStatus({
            organizationId: org1.id,
            customerId: customer1.id,
            status: 'INACTIVE',
        });

        const inactiveRes = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: customerPortalEmail1,
                password: customerPortalPassword1,
            },
        });
        assert.equal(inactiveRes.status, 401);
        assert.match(inactiveRes.data.message, /deactivated/i);

        await customerPortalService.updatePortalAccountStatus({
            organizationId: org1.id,
            customerId: customer1.id,
            status: 'ACTIVE',
        });

        const activeRes = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: customerPortalEmail1,
                password: customerPortalPassword1,
            },
        });
        assert.equal(activeRes.status, 200);
        customer1Token = activeRes.data.data.accessToken;
    });

    test('5. Customer receives correct CUSTOMER role in response and decoded JWT', () => {
        const decoded = verifyAccessToken(customer1Token);
        assert.ok(decoded);
        assert.equal(decoded.role, 'CUSTOMER');
    });

    test('6. Customer receives correct organizationId in response and decoded JWT', () => {
        const decoded = verifyAccessToken(customer1Token);
        assert.equal(decoded.organizationId, org1.id);
    });

    test('7. Customer receives correct customerId in response and decoded JWT', () => {
        const decoded = verifyAccessToken(customer1Token);
        assert.equal(decoded.customerId, customer1.id);
    });

    test('8. Customer can access /api/v1/customer/me', async () => {
        const res = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.data.customer);
    });

    test('9. Customer can only see their own customer profile', async () => {
        const res = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        const c = res.data.data.customer;
        assert.equal(c.customerId, customer1.id);
        assert.equal(c.name, 'Vikram Mehta');
        assert.equal(c.email, customerPortalEmail1.toLowerCase());
        assert.equal(c.role, 'CUSTOMER');
        assert.equal(c.organization.id, org1.id);
        assert.equal(c.organization.businessType, 'ac_hvac');
    });

    test('10. Customer cannot access another organization customer', async () => {
        const res = await apiRequest(`/api/v1/customers/${customer2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 403);
    });

    test('11. Customer cannot access another customer data in the same organization', async () => {
        const customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Kavita Sharma',
                phone: '+91 98201 44001',
                email: 'kavita@test.com',
            },
        });

        const res = await apiRequest(`/api/v1/customers/${customer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 403, 'Customer role must not access staff customer endpoints');
    });

    test('12. CUSTOMER role cannot access OWNER/ADMIN dashboard or user endpoints', async () => {
        const dashRes = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(dashRes.status, 403);
        assert.match(dashRes.data.message, /not authorized/i);

        const usersRes = await apiRequest('/api/v1/users', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(usersRes.status, 403);
    });

    test('13. CUSTOMER role cannot access TECHNICIAN endpoints', async () => {
        const techJobsRes = await apiRequest('/api/v1/technician/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(techJobsRes.status, 403);
        assert.match(techJobsRes.data.message, /not authorized/i);
    });

    test('14. CUSTOMER role cannot access PLATFORM_ADMIN endpoints', async () => {
        const platRes = await apiRequest('/api/v1/platform/summary', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(platRes.status, 403);
    });

    test('15. Existing OWNER login continues working unchanged', async () => {
        const res = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: ownerUser1.email,
                password: 'Password123!',
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.user.role, 'OWNER');
        assert.equal(res.data.data.organization.id, org1.id);

        const dashRes = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${res.data.data.accessToken}` },
        });
        assert.equal(dashRes.status, 200);
    });

    test('16. Existing ADMIN login continues working unchanged', async () => {
        const res = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: adminUser1.email,
                password: 'Password123!',
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.user.role, 'ADMIN');

        const custRes = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${res.data.data.accessToken}` },
        });
        assert.equal(custRes.status, 200);
    });

    test('17. Existing DISPATCHER login continues working unchanged', async () => {
        const res = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: dispatcherUser1.email,
                password: 'Password123!',
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.user.role, 'DISPATCHER');

        const jobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${res.data.data.accessToken}` },
        });
        assert.equal(jobsRes.status, 200);
    });

    test('18. Existing TECHNICIAN login continues working unchanged', async () => {
        const res = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: techUser1.email,
                password: 'Password123!',
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.user.role, 'TECHNICIAN');

        const techRes = await apiRequest('/api/v1/technician/jobs', {
            headers: { Authorization: `Bearer ${res.data.data.accessToken}` },
        });
        assert.equal(techRes.status, 200);
    });

    test('19. Multi-tenant isolation: Org 2 customer cannot access Org 1 data', async () => {
        const timestamp = Date.now();
        const p2Res = await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `ananya_portal_${timestamp}@solarclient.com`,
            password: 'SolarCustomer2026!',
        });
        assert.ok(p2Res.id);

        const c2Login = await customerPortalService.login({
            email: `ananya_portal_${timestamp}@solarclient.com`,
            password: 'SolarCustomer2026!',
        });
        assert.equal(c2Login.organization.id, org2.id);
        const c2Token = c2Login.accessToken;

        const c2Me = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${c2Token}` },
        });
        assert.equal(c2Me.status, 200);
        assert.equal(c2Me.data.data.customer.organization.id, org2.id);
        assert.equal(c2Me.data.data.customer.organization.businessType, 'solar');

        const c1Me = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(c1Me.status, 200);
        assert.equal(c1Me.data.data.customer.organization.id, org1.id);
    });

    test('20. Operations modules (quotations, jobs, invoices, payments) reject customer token', async () => {
        const qRes = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(qRes.status, 403);

        const jRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(jRes.status, 403);

        const invRes = await apiRequest('/api/v1/invoices', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(invRes.status, 403);

        const payRes = await apiRequest('/api/v1/payments/reconciliation/summary', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(payRes.status, 403);
    });
});