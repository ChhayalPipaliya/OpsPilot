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

describe('STEP 2 — CUSTOMER PORTAL DASHBOARD & NAVIGATION FOUNDATION', () => {
    let org1;
    let org2;
    let ownerUser1;
    let ownerToken1;
    let adminUser1;
    let adminToken1;
    let dispatcherUser1;
    let dispatcherToken1;
    let techUser1;
    let techToken1;
    let customer1;
    let customer2;
    let customer1PortalEmail;
    let customer1PortalPassword;
    let customer1PortalAccount;
    let customer1Token;
    let customer2PortalEmail;
    let customer2PortalPassword;
    let customer2PortalAccount;
    let customer2Token;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const timestamp = Date.now();

        const reg1 = await authService.register({
            businessName: `Apex Climate Solutions ${timestamp}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${timestamp}@step2test.com`,
            phone: '+919888800001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerUser1 = reg1.user;
        ownerToken1 = reg1.accessToken;

        const adminEmail = `apex_admin_${timestamp}@step2test.com`;
        const adminPw = await hashPassword('Password123!');
        const adminRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Admin', $2, '+919888800002', $3, 'ADMIN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, adminEmail, adminPw]
        );
        adminUser1 = adminRes.rows[0];
        const adminLogin = await authService.login({ email: adminEmail, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        const dispEmail = `apex_disp_${timestamp}@step2test.com`;
        const dispPw = await hashPassword('Password123!');
        const dispRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Dispatcher', $2, '+919888800003', $3, 'DISPATCHER', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, dispEmail, dispPw]
        );
        dispatcherUser1 = dispRes.rows[0];
        const dispLogin = await authService.login({ email: dispEmail, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        const techEmail = `apex_tech_${timestamp}@step2test.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Technician', $2, '+919888800004', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, techEmail, techPw]
        );
        techUser1 = techUserRes.rows[0];
        await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Apex Technician', '+919888800004', $3, 'available')`,
            [org1.id, techUser1.id, techEmail]
        );
        const techLogin = await authService.login({ email: techEmail, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Rahul Sharma',
                email: `rahul_${timestamp}@customerdomain.com`,
                phone: '+919876543210',
                addressLine1: '42 MG Road, Indiranagar',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560038',
                customerType: 'RESIDENTIAL',
            },
        });

        customer1PortalEmail = `rahul_${timestamp}@customerdomain.com`;
        customer1PortalPassword = 'CustomerSecure123!';
        customer1PortalAccount = await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: customer1PortalEmail,
            phone: '+919876543210',
            password: customer1PortalPassword,
        });

        const c1Login = await customerPortalService.login({
            email: customer1PortalEmail,
            password: customer1PortalPassword,
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        const reg2 = await authService.register({
            businessName: `SunPower Solar Solutions ${timestamp}`,
            ownerName: 'SunPower Owner',
            email: `sunpower_owner_${timestamp}@step2test.com`,
            phone: '+919777700001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Ananya Roy',
                email: `ananya_${timestamp}@solarcustomer.com`,
                phone: '+919777799999',
                addressLine1: '88 Park Street',
                city: 'Kolkata',
                state: 'West Bengal',
                postalCode: '700016',
                customerType: 'COMMERCIAL',
            },
        });

        customer2PortalEmail = `ananya_${timestamp}@solarcustomer.com`;
        customer2PortalPassword = 'SolarSecure123!';
        customer2PortalAccount = await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: customer2PortalEmail,
            phone: '+919777799999',
            password: customer2PortalPassword,
        });

        const c2Login = await customerPortalService.login({
            email: customer2PortalEmail,
            password: customer2PortalPassword,
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;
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
        await closeRedisClient();
    });

    test('1. CUSTOMER can authenticate and receive valid tokens', async () => {
        const res = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: customer1PortalEmail,
                password: customer1PortalPassword,
            },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.success);
        assert.ok(res.data.data.accessToken);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.customerId, customer1.id);
        assert.equal(res.data.data.organization.id, org1.id);
    });

    test('2. CUSTOMER can access /api/v1/customer/me', async () => {
        const res = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.success);
        assert.ok(res.data.data.customer);
    });

    test('3. /me returns only authenticated customer data, including status and business vertical', async () => {
        const res = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        const cust = res.data.data.customer;
        assert.equal(cust.customerId, customer1.id);
        assert.equal(cust.name, 'Rahul Sharma');
        assert.equal(cust.email, customer1PortalEmail);
        assert.equal(cust.role, 'CUSTOMER');
        assert.equal(cust.status, 'ACTIVE');
        assert.equal(cust.city, 'Bengaluru');
        assert.equal(cust.organization.id, org1.id);
        assert.equal(cust.organization.businessType, 'ac_hvac');
    });

    test('4. Customer cannot access another customer data in the same organization', async () => {
        const customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Vikram Singh',
                email: `vikram_${Date.now()}@test.com`,
                phone: '+919888877777',
            },
        });

        const res = await apiRequest(`/api/v1/customers/${customer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 403, 'Customer role must not access internal customer endpoints');
    });

    test('5. Customer cannot access another organization data (cross-tenant isolation)', async () => {
        const res = await apiRequest(`/api/v1/customers/${customer2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 403);

        const c2Me = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer2Token}` },
        });
        assert.equal(c2Me.status, 200);
        assert.equal(c2Me.data.data.customer.organization.id, org2.id);
        assert.equal(c2Me.data.data.customer.organization.businessType, 'solar');
        assert.notEqual(c2Me.data.data.customer.organization.id, org1.id);
    });

    test('6. CUSTOMER cannot access internal staff-only endpoints', async () => {
        const dash = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(dash.status, 403);

        const users = await apiRequest('/api/v1/users', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(users.status, 403);

        const custs = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(custs.status, 403);

        const jobs = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(jobs.status, 403);

        const quotes = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(quotes.status, 403);

        const invoices = await apiRequest('/api/v1/invoices', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(invoices.status, 403);
    });

    test('7. CUSTOMER cannot access technician-only endpoints', async () => {
        const techRes = await apiRequest('/api/v1/technician/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(techRes.status, 403);
    });

    test('8. CUSTOMER cannot access platform admin endpoints', async () => {
        const platRes = await apiRequest('/api/v1/platform/summary', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(platRes.status, 403);

        const platOrgs = await apiRequest('/api/v1/platform/organizations', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(platOrgs.status, 403);
    });

    test('9. Existing OWNER authentication still works and accesses staff dashboard', async () => {
        const loginRes = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: ownerUser1.email,
                password: 'Password123!',
            },
        });
        assert.equal(loginRes.status, 200);
        assert.equal(loginRes.data.data.user.role, 'OWNER');

        const dashRes = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(dashRes.status, 200);
    });

    test('10. Existing ADMIN authentication still works and accesses admin routes', async () => {
        const custRes = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${adminToken1}` },
        });
        assert.equal(custRes.status, 200);

        const usersRes = await apiRequest('/api/v1/users', {
            headers: { Authorization: `Bearer ${adminToken1}` },
        });
        assert.equal(usersRes.status, 200);
    });

    test('11. Existing DISPATCHER authentication still works', async () => {
        const jobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${dispatcherToken1}` },
        });
        assert.equal(jobsRes.status, 200);
    });

    test('12. Existing TECHNICIAN authentication still works', async () => {
        const techJobs = await apiRequest('/api/v1/technician/jobs', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(techJobs.status, 200);
    });

    test('13. Tenant isolation remains intact across distinct customer accounts and orgs', async () => {
        const c1Profile = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(c1Profile.data.data.customer.organization.name, org1.name);
        assert.equal(c1Profile.data.data.customer.organization.businessType, 'ac_hvac');

        const c2Profile = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer2Token}` },
        });
        assert.equal(c2Profile.data.data.customer.organization.name, org2.name);
        assert.equal(c2Profile.data.data.customer.organization.businessType, 'solar');

        const crossCust = await apiRequest(`/api/v1/customers/${customer2.id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(crossCust.status, 404, 'Cross-tenant customer access must return 404');
    });
});
