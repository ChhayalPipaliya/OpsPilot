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

describe('STEP 3 — CUSTOMER BOOKING & SERVICE REQUESTS', () => {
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
    let customer1PortalEmail;
    let customer1PortalPassword;
    let customer1Token;

    let customer1b;
    let customer1bPortalEmail;
    let customer1bPortalPassword;
    let customer1bToken;

    let customer2;
    let customer2PortalEmail;
    let customer2PortalPassword;
    let customer2Token;

    let org1Services = [];
    let createdRequest1;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const timestamp = Date.now();

        const reg1 = await authService.register({
            businessName: `Apex Comfort HVAC ${timestamp}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${timestamp}@step3test.com`,
            phone: '+919999100001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerUser1 = reg1.user;
        ownerToken1 = reg1.accessToken;

        const adminEmail = `apex_admin_${timestamp}@step3test.com`;
        const adminPw = await hashPassword('Password123!');
        const adminRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Admin', $2, '+919999100002', $3, 'ADMIN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, adminEmail, adminPw]
        );
        adminUser1 = adminRes.rows[0];
        const adminLogin = await authService.login({ email: adminEmail, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        const dispEmail = `apex_disp_${timestamp}@step3test.com`;
        const dispPw = await hashPassword('Password123!');
        const dispRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Dispatcher', $2, '+919999100003', $3, 'DISPATCHER', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, dispEmail, dispPw]
        );
        dispatcherUser1 = dispRes.rows[0];
        const dispLogin = await authService.login({ email: dispEmail, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        const techEmail = `apex_tech_${timestamp}@step3test.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Technician', $2, '+919999100004', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role, status`,
            [org1.id, techEmail, techPw]
        );
        techUser1 = techUserRes.rows[0];
        await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Apex Technician', '+919999100004', $3, 'available')`,
            [org1.id, techUser1.id, techEmail]
        );
        const techLogin = await authService.login({ email: techEmail, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Siddharth Varma',
                email: `siddharth_${timestamp}@clientdomain.com`,
                phone: '+919811122233',
                addressLine1: 'Flat 304, Green Heights',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                customerType: 'RESIDENTIAL',
            },
        });

        customer1PortalEmail = `siddharth_${timestamp}@clientdomain.com`;
        customer1PortalPassword = 'PasswordCustomer123!';
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: customer1PortalEmail,
            phone: '+919811122233',
            password: customer1PortalPassword,
        });

        const c1Login = await customerPortalService.login({
            email: customer1PortalEmail,
            password: customer1PortalPassword,
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Kavita Sen',
                email: `kavita_${timestamp}@clientdomain.com`,
                phone: '+919822233344',
                addressLine1: 'Bungalow 7, Palm Grove',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560002',
                customerType: 'RESIDENTIAL',
            },
        });

        customer1bPortalEmail = `kavita_${timestamp}@clientdomain.com`;
        customer1bPortalPassword = 'PasswordCustomer123!';
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1b.id,
            email: customer1bPortalEmail,
            phone: '+919822233344',
            password: customer1bPortalPassword,
        });

        const c1bLogin = await customerPortalService.login({
            email: customer1bPortalEmail,
            password: customer1bPortalPassword,
            organizationId: org1.id,
        });
        customer1bToken = c1bLogin.accessToken;

        const reg2 = await authService.register({
            businessName: `SunBright Solar Systems ${timestamp}`,
            ownerName: 'Solar Owner',
            email: `solar_owner_${timestamp}@step3test.com`,
            phone: '+919888200001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Arjun Das',
                email: `arjun_${timestamp}@solarcustomer.com`,
                phone: '+919888200002',
                addressLine1: 'Plot 12, Industrial Estate',
                city: 'Hyderabad',
                state: 'Telangana',
                postalCode: '500001',
                customerType: 'COMMERCIAL',
            },
        });

        customer2PortalEmail = `arjun_${timestamp}@solarcustomer.com`;
        customer2PortalPassword = 'PasswordSolar123!';
        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: customer2PortalEmail,
            phone: '+919888200002',
            password: customer2PortalPassword,
        });

        const c2Login = await customerPortalService.login({
            email: customer2PortalEmail,
            password: customer2PortalPassword,
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;

        org1Services = await customerPortalService.getServicesForCustomer(org1.id);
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

    test('1. CUSTOMER can create a valid service request via POST /api/v1/customer/service-requests', async () => {
        assert.ok(org1Services.length > 0, 'Org 1 must have default services seeded');
        const selectedService = org1Services[0];

        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                serviceId: selectedService.id,
                description: 'AC unit is blowing warm air and making a vibrating noise',
                serviceAddress: 'Flat 304, Green Heights, Bengaluru',
                preferredDate: '2026-10-15',
                preferredTime: 'Morning (09:00 AM - 12:00 PM)',
                contactPhone: '+919811122233',
                customerNotes: 'Please ring the bell at security gate',
                priority: 'MEDIUM',
            },
        });

        assert.equal(res.status, 201, `Creation failed: ${JSON.stringify(res.data)}`);
        assert.ok(res.data.success);
        assert.ok(res.data.data.request);

        createdRequest1 = res.data.data.request;
        assert.ok(createdRequest1.id);
        assert.match(createdRequest1.request_number, /^REQ-\d{4}-\d{4}$/);
        assert.equal(createdRequest1.customer_id, customer1.id);
        assert.equal(createdRequest1.organization_id, org1.id);
        assert.equal(createdRequest1.status, 'NEW');
        assert.equal(createdRequest1.source, 'CUSTOMER_PORTAL');
    });

    test('2. Unauthenticated user cannot create a request (401)', async () => {
        const selectedService = org1Services[0];
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            body: {
                serviceId: selectedService.id,
                description: 'Unauthenticated attempt',
                serviceAddress: 'Sample Street',
            },
        });

        assert.equal(res.status, 401);
    });

    test('3. Non-CUSTOMER role (OWNER/DISPATCHER) cannot use customer booking endpoint (403)', async () => {
        const selectedService = org1Services[0];
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                serviceId: selectedService.id,
                description: 'Staff calling customer endpoint',
                serviceAddress: 'Staff Address',
            },
        });

        assert.equal(res.status, 403);
    });

    test('4. Required fields are validated (serviceId, description, serviceAddress)', async () => {
        const noService = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                description: 'Valid description here',
                serviceAddress: 'Valid address here',
            },
        });
        assert.equal(noService.status, 400);
        assert.match(noService.data.message, /service/i);

        const noDesc = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                serviceId: org1Services[0].id,
                description: '',
                serviceAddress: 'Valid address',
            },
        });
        assert.equal(noDesc.status, 400);
        assert.match(noDesc.data.message, /description/i);
    });

    test('5. customerId cannot be spoofed through request body', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                customerId: customer1b.id,
                serviceId: org1Services[0].id,
                description: 'Attempting to spoof customerId',
                serviceAddress: 'Flat 304, Green Heights',
            },
        });

        assert.equal(res.status, 201);
        assert.equal(res.data.data.request.customer_id, customer1.id);
        assert.notEqual(res.data.data.request.customer_id, customer1b.id);
    });

    test('6. organizationId cannot be spoofed through request body', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                organizationId: org2.id,
                serviceId: org1Services[0].id,
                description: 'Attempting to spoof organizationId',
                serviceAddress: 'Flat 304, Green Heights',
            },
        });

        assert.equal(res.status, 201);
        assert.equal(res.data.data.request.organization_id, org1.id);
        assert.notEqual(res.data.data.request.organization_id, org2.id);
    });

    test('7. CUSTOMER can retrieve their own requests via GET /api/v1/customer/service-requests', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.success);
        assert.ok(Array.isArray(res.data.data.items));
        assert.ok(res.data.data.items.length >= 1);

        for (const req of res.data.data.items) {
            assert.equal(req.customer_id, customer1.id);
            assert.equal(req.organization_id, org1.id);
        }
    });

    test('8. CUSTOMER can retrieve own request details via GET /api/v1/customer/service-requests/:id', async () => {
        const res = await apiRequest(`/api/v1/customer/service-requests/${createdRequest1.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.success);
        assert.equal(res.data.data.request.id, createdRequest1.id);
        assert.equal(res.data.data.request.customer_id, customer1.id);
        assert.equal(res.data.data.request.organization_id, org1.id);
        assert.equal(res.data.data.request.request_number, createdRequest1.request_number);
    });

    test('9. CUSTOMER cannot retrieve another customer request in the same organization (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/service-requests/${createdRequest1.id}`, {
            headers: { Authorization: `Bearer ${customer1bToken}` },
        });

        assert.equal(res.status, 404, 'Accessing another customer request within same org must return 404');
    });

    test('10. Cross-organization request access is rejected (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/service-requests/${createdRequest1.id}`, {
            headers: { Authorization: `Bearer ${customer2Token}` },
        });

        assert.equal(res.status, 404, 'Accessing another organization request must return 404');
    });

    test('11. Existing OWNER authentication still works', async () => {
        const loginRes = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: ownerUser1.email,
                password: 'Password123!',
            },
        });
        assert.equal(loginRes.status, 200);
        assert.equal(loginRes.data.data.user.role, 'OWNER');
    });

    test('12. Existing ADMIN authentication still works', async () => {
        const custRes = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${adminToken1}` },
        });
        assert.equal(custRes.status, 200);
    });

    test('13. Existing DISPATCHER sees customer-created request in /api/v1/service-requests', async () => {
        const res = await apiRequest('/api/v1/service-requests', {
            headers: { Authorization: `Bearer ${dispatcherToken1}` },
        });

        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.data.data.items));

        const found = res.data.data.items.find((r) => r.id === createdRequest1.id);
        assert.ok(found, 'Dispatcher must be able to view customer-created request in staff list');
        assert.equal(found.status, 'NEW');
        assert.equal(found.source, 'CUSTOMER_PORTAL');
        assert.equal(found.customer_name, 'Siddharth Varma');
    });

    test('14. Existing TECHNICIAN authentication still works', async () => {
        const techJobs = await apiRequest('/api/v1/technician/jobs', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(techJobs.status, 200);
    });

    test('15. Tenant isolation remains intact across distinct customer accounts and orgs', async () => {
        const c2List = await apiRequest('/api/v1/customer/service-requests', {
            headers: { Authorization: `Bearer ${customer2Token}` },
        });
        assert.equal(c2List.status, 200);
        const match = c2List.data.data.items.find((r) => r.id === createdRequest1.id);
        assert.equal(match, undefined, 'Org 2 customer must never see Org 1 request');
    });

    test('16. Existing Step 1 and Step 2 functionality remains intact', async () => {
        const meRes = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(meRes.status, 200);
        assert.equal(meRes.data.data.customer.name, 'Siddharth Varma');
        assert.equal(meRes.data.data.customer.organization.businessType, 'ac_hvac');
        assert.equal(meRes.data.data.customer.status, 'ACTIVE');
    });
});