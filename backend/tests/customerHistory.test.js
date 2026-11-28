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
        return { status: response.status, data };
    }
    const text = await response.text().catch(() => '');
    return { status: response.status, text };
}

describe('CUSTOMER PORTAL: SERVICE HISTORY', () => {
    let org1;
    let ownerToken1;
    let adminToken1;
    let dispatcherToken1;
    let techToken1;
    let customer1;
    let customer1Token;
    let customer1b;
    let customer1bToken;
    let customerEmpty;
    let customerEmptyToken;
    let org2;
    let customer2;
    let customer2Token;
    let jobCompleted1;
    let jobCancelled1;
    let jobActive1;
    let jobForCustomer1b;
    let jobOrg2;
    let invoiceCompleted1;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const ts = Date.now();

        const reg1 = await authService.register({
            businessName: `Hist HVAC Org ${ts}`,
            ownerName: 'Hist HVAC Owner',
            email: `hist_owner_${ts}@test.com`,
            phone: '+919911000001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        const defaultPw = await hashPassword('Password123!');

        await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Hist Admin', $2, '+919911000002', $3, 'ADMIN', 'ACTIVE') RETURNING *`,
            [org1.id, `hist_admin_${ts}@test.com`, defaultPw]
        );
        const adminLogin = await authService.login({ email: `hist_admin_${ts}@test.com`, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Hist Dispatcher', $2, '+919911000003', $3, 'DISPATCHER', 'ACTIVE') RETURNING *`,
            [org1.id, `hist_disp_${ts}@test.com`, defaultPw]
        );
        const dispLogin = await authService.login({ email: `hist_disp_${ts}@test.com`, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        const techUserRow = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Hist Technician', $2, '+919911000004', $3, 'TECHNICIAN', 'ACTIVE') RETURNING *`,
            [org1.id, `hist_tech_${ts}@test.com`, defaultPw]
        );
        const techRow = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Ramesh Tech', '+919911000004', $3, 'available') RETURNING *`,
            [org1.id, techUserRow.rows[0].id, `hist_tech_${ts}@test.com`]
        );
        const techLogin = await authService.login({ email: `hist_tech_${ts}@test.com`, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Karan Mehra',
                email: `karan_${ts}@customerdomain.com`,
                phone: '+919811190001',
                addressLine1: 'Tower A, Flat 402, Nirvana',
                city: 'Gurugram',
                state: 'Haryana',
                postalCode: '122001',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `karan_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const c1Login = await customerPortalService.login({
            email: `karan_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Pooja Verma',
                email: `pooja_${ts}@customerdomain.com`,
                phone: '+919811190002',
                addressLine1: 'Villa 14, Palm Grove',
                city: 'Gurugram',
                state: 'Haryana',
                postalCode: '122002',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1b.id,
            email: `pooja_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const c1bLogin = await customerPortalService.login({
            email: `pooja_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1bToken = c1bLogin.accessToken;

        customerEmpty = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Vikram Empty',
                email: `vikram_empty_${ts}@customerdomain.com`,
                phone: '+919811190003',
                addressLine1: 'Block C, Apt 101',
                city: 'Noida',
                state: 'UP',
                postalCode: '201301',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customerEmpty.id,
            email: `vikram_empty_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const cEmptyLogin = await customerPortalService.login({
            email: `vikram_empty_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customerEmptyToken = cEmptyLogin.accessToken;

        const reg2 = await authService.register({
            businessName: `Hist Solar Org ${ts}`,
            ownerName: 'Hist Solar Owner',
            email: `hist_solar_owner_${ts}@test.com`,
            phone: '+919922000001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Amit Patel',
                email: `amit_solar_${ts}@customerdomain.com`,
                phone: '+919822290001',
                addressLine1: 'Plot 88, Infocity',
                city: 'Gandhinagar',
                state: 'Gujarat',
                postalCode: '382007',
                customerType: 'COMMERCIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `amit_solar_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const c2Login = await customerPortalService.login({
            email: `amit_solar_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;
        // Get services for org1
        const org1Services = await customerPortalService.getServicesForCustomer(org1.id);
        const service1 = org1Services[0];

        const jCompRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, technician_id, service_id, job_number, status, title, description, scheduled_at, completed_at)
             VALUES ($1, $2, $3, $4, $5, 'COMPLETED', 'AC Overhaul and Coil Clean', 'Full seasonal chemical service', NOW() - INTERVAL '3 days', NOW() - INTERVAL '2 days')
             RETURNING *`,
            [org1.id, customer1.id, techRow.rows[0].id, service1?.id || null, `JOB-HIST-001-${ts}`]
        );
        jobCompleted1 = jCompRes.rows[0];

        await query(
            `INSERT INTO job_execution_records (organization_id, job_id, technician_id, work_performed, completed_at)
             VALUES ($1, $2, $3, 'Cleaned outdoor coil and replaced capacitor', NOW() - INTERVAL '2 days')`,
            [org1.id, jobCompleted1.id, techRow.rows[0].id]
        );

        const invRes = await query(
            `INSERT INTO invoices (organization_id, customer_id, job_id, invoice_number, status, subtotal, tax_amount, total_amount, balance_due, currency, paid_at)
             VALUES ($1, $2, $3, $4, 'PAID', 2500.00, 450.00, 2950.00, 0.00, 'INR', NOW() - INTERVAL '2 days')
             RETURNING *`,
            [org1.id, customer1.id, jobCompleted1.id, `INV-HIST-001-${ts}`]
        );
        invoiceCompleted1 = invRes.rows[0];

        const jCancRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, technician_id, service_id, job_number, status, title, description, scheduled_at)
             VALUES ($1, $2, $3, $4, $5, 'CANCELLED', 'Duct Inspection Visit', 'Customer cancelled due to travel', NOW() - INTERVAL '7 days')
             RETURNING *`,
            [org1.id, customer1.id, techRow.rows[0].id, service1?.id || null, `JOB-HIST-002-${ts}`]
        );
        jobCancelled1 = jCancRes.rows[0];

        const jActiveRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, technician_id, service_id, job_number, status, title, scheduled_at)
             VALUES ($1, $2, $3, $4, $5, 'IN_PROGRESS', 'Active Filter Replacement', NOW() + INTERVAL '1 day')
             RETURNING *`,
            [org1.id, customer1.id, techRow.rows[0].id, service1?.id || null, `JOB-HIST-003-${ts}`]
        );
        jobActive1 = jActiveRes.rows[0];

        const j1bRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, technician_id, service_id, job_number, status, title, scheduled_at, completed_at)
             VALUES ($1, $2, $3, $4, $5, 'COMPLETED', 'Customer 1b Private Service', NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days')
             RETURNING *`,
            [org1.id, customer1b.id, techRow.rows[0].id, service1?.id || null, `JOB-HIST-1B-${ts}`]
        );
        jobForCustomer1b = j1bRes.rows[0];

        const jOrg2Res = await query(
            `INSERT INTO jobs (organization_id, customer_id, job_number, status, title, scheduled_at, completed_at)
             VALUES ($1, $2, $3, 'COMPLETED', 'Org 2 Solar Panel Check', NOW() - INTERVAL '1 day', NOW())
             RETURNING *`,
            [org2.id, customer2.id, `JOB-HIST-ORG2-${ts}`]
        );
        jobOrg2 = jOrg2Res.rows[0];
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeRedisClient();
        await closeDbPool();
    });

    test('1. Customer can see own service history via GET /api/v1/customer/history', async () => {
        const res = await apiRequest('/api/v1/customer/history', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(Array.isArray(res.data.data.items), 'items should be an array');
        assert.ok(res.data.data.items.length >= 2, 'Customer 1 should have at least 2 history records');

        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(jobNumbers.includes(jobCompleted1.job_number), 'Completed job must be present in history');
        assert.ok(jobNumbers.includes(jobCancelled1.job_number), 'Cancelled job must be present in history');
    });

    test('2. Customer cannot see another customer\'s history in same organization', async () => {
        const res = await apiRequest('/api/v1/customer/history', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(!jobNumbers.includes(jobForCustomer1b.job_number), 'Customer 1 must not see Customer 1b jobs');
    });

    test('3. Customer cannot see records from another organization/tenant', async () => {
        const res = await apiRequest('/api/v1/customer/history', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(!jobNumbers.includes(jobOrg2.job_number), 'Customer 1 must not see Org 2 jobs');
    });

    test('4. Staff role (OWNER, ADMIN, DISPATCHER, TECHNICIAN) cannot access /customer/history (403)', async () => {
        for (const token of [ownerToken1, adminToken1, dispatcherToken1, techToken1]) {
            const res = await apiRequest('/api/v1/customer/history', {
                headers: { Authorization: `Bearer ${token}` },
            });
            assert.equal(res.status, 403, `Staff token should receive 403 Forbidden, got ${res.status}`);
        }
    });

    test('4b. Unauthenticated access returns 401 Unauthorized', async () => {
        const res = await apiRequest('/api/v1/customer/history');
        assert.equal(res.status, 401);
    });

    test('5. customerId cannot be spoofed through query parameter', async () => {
        const res = await apiRequest(`/api/v1/customer/history?customerId=${customer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(!jobNumbers.includes(jobForCustomer1b.job_number), 'Query spoofed customerId must be ignored');
    });

    test('6. organizationId cannot be spoofed through query parameter', async () => {
        const res = await apiRequest(`/api/v1/customer/history?organizationId=${org2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(!jobNumbers.includes(jobOrg2.job_number), 'Query spoofed organizationId must be ignored');
    });

    test('7. Active jobs do not appear in history by default; Completed & Cancelled records appear with full safe metadata', async () => {
        const res = await apiRequest('/api/v1/customer/history', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const jobNumbers = res.data.data.items.map((j) => j.job_number);
        assert.ok(!jobNumbers.includes(jobActive1.job_number), 'Active job (IN_PROGRESS) must NOT appear in history');

        const completedItem = res.data.data.items.find((j) => j.job_number === jobCompleted1.job_number);
        assert.ok(completedItem, 'Completed item must exist in results');
        assert.equal(completedItem.status, 'COMPLETED');
        assert.equal(completedItem.technician_name, 'Ramesh Tech');
        assert.equal(completedItem.technician_phone, '+919911000004');
        assert.equal(completedItem.technician_email, undefined, 'Technician private email must NOT be exposed');
        assert.ok(completedItem.completed_at, 'Completed timestamp must be present');
        assert.equal(completedItem.service_report_available, true, 'Report availability must be true');
        assert.equal(completedItem.invoice_number, invoiceCompleted1.invoice_number);
        assert.equal(completedItem.invoice_status, 'PAID');
        assert.equal(parseFloat(completedItem.invoice_amount), 2950.00);

        assert.equal(completedItem.customer_city, 'Gurugram');
    });

    test('7b. Filter by status: COMPLETED returns only completed records', async () => {
        const res = await apiRequest('/api/v1/customer/history?status=COMPLETED', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        for (const item of res.data.data.items) {
            assert.equal(item.status, 'COMPLETED');
        }
    });

    test('7c. Filter by status: CANCELLED returns only cancelled records', async () => {
        const res = await apiRequest('/api/v1/customer/history?status=CANCELLED', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        for (const item of res.data.data.items) {
            assert.equal(item.status, 'CANCELLED');
        }
    });

    test('8. Customer with no past service activity receives empty history response', async () => {
        const res = await apiRequest('/api/v1/customer/history', {
            headers: { Authorization: `Bearer ${customerEmptyToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.deepEqual(res.data.data.items, []);
        assert.equal(res.data.data.pagination.total, 0);
    });

    test('9. Pagination functions correctly with limit and page parameters', async () => {
        const res = await apiRequest('/api/v1/customer/history?page=1&limit=1', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.items.length, 1);
        assert.equal(res.data.data.pagination.page, 1);
        assert.equal(res.data.data.pagination.limit, 1);
        assert.ok(res.data.data.pagination.total >= 2);
        assert.ok(res.data.data.pagination.totalPages >= 2);
        assert.equal(res.data.data.pagination.hasNext, true);
        assert.equal(res.data.data.pagination.hasPrev, false);

        const resPage2 = await apiRequest('/api/v1/customer/history?page=2&limit=1', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(resPage2.status, 200);
        assert.equal(resPage2.data.data.items.length, 1);
        assert.notEqual(resPage2.data.data.items[0].id, res.data.data.items[0].id);
        assert.equal(resPage2.data.data.pagination.page, 2);
        assert.equal(resPage2.data.data.pagination.hasPrev, true);
    });

    test('10. Existing customer jobs endpoint remains functional and isolated', async () => {
        const resJobs = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(resJobs.status, 200);
        assert.ok(Array.isArray(resJobs.data.data.items));

        const jobNumbers = resJobs.data.data.items.map((j) => j.job_number);
        assert.ok(jobNumbers.includes(jobActive1.job_number), 'Jobs endpoint must still return active jobs');
    });

    test('10b. Existing customer invoices endpoint remains functional', async () => {
        const resInvoices = await apiRequest('/api/v1/customer/invoices', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(resInvoices.status, 200);
        assert.ok(Array.isArray(resInvoices.data.data.items));
    });

    test('10c. Existing customer booking flow remains functional', async () => {
        const services = await customerPortalService.getServicesForCustomer(org1.id);
        const resBooking = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                serviceId: services[0].id,
                description: 'Seasonal checkup request',
                serviceAddress: 'Tower A, Flat 402, Nirvana, Gurugram',
            },
        });

        assert.equal(resBooking.status, 201);
        assert.equal(resBooking.data.success, true);
        assert.ok(resBooking.data.data.request.request_number);
    });
});
