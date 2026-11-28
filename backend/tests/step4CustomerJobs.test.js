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

describe('STEP 4 — CUSTOMER PORTAL: MY JOBS', () => {
    let org1;
    let ownerToken1;
    let adminToken1;
    let dispatcherToken1;
    let techToken1;
    let customer1;
    let customer1Token;
    let customer1b;
    let customer1bToken;
    let org2;
    let customer2;
    let customer2Token;
    let org1Services;
    let jobNew;
    let jobAssigned;
    let jobCompleted;
    let jobCancelled;
    let jobForCustomer1b;
    let jobOrg2;
    let requestLinkedToJob;
    let jobLinked;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const ts = Date.now();

        const reg1 = await authService.register({
            businessName: `Step4 HVAC Org ${ts}`,
            ownerName: 'HVAC Owner',
            email: `hvac_owner_${ts}@step4test.com`,
            phone: '+919900000001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        const adminPw = await hashPassword('Password123!');
        const adminRow = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'HVAC Admin', $2, '+919900000002', $3, 'ADMIN', 'ACTIVE') RETURNING *`,
            [org1.id, `hvac_admin_${ts}@step4test.com`, adminPw]
        );
        const adminLogin = await authService.login({ email: `hvac_admin_${ts}@step4test.com`, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        const dispRow = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'HVAC Dispatcher', $2, '+919900000003', $3, 'DISPATCHER', 'ACTIVE') RETURNING *`,
            [org1.id, `hvac_disp_${ts}@step4test.com`, adminPw]
        );
        const dispLogin = await authService.login({ email: `hvac_disp_${ts}@step4test.com`, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        const techUserRow = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'HVAC Technician', $2, '+919900000004', $3, 'TECHNICIAN', 'ACTIVE') RETURNING *`,
            [org1.id, `hvac_tech_${ts}@step4test.com`, adminPw]
        );
        const techRow = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'HVAC Technician', '+919900000004', $3, 'available') RETURNING *`,
            [org1.id, techUserRow.rows[0].id, `hvac_tech_${ts}@step4test.com`]
        );
        const techLogin = await authService.login({ email: `hvac_tech_${ts}@step4test.com`, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Rajan Malhotra',
                email: `rajan_${ts}@customerdomain.com`,
                phone: '+919811100001',
                addressLine1: 'Flat 12, Sunrise Towers',
                city: 'Delhi',
                state: 'Delhi',
                postalCode: '110001',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `rajan_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const c1Login = await customerPortalService.login({
            email: `rajan_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Sneha Iyer',
                email: `sneha_${ts}@customerdomain.com`,
                phone: '+919811100002',
                addressLine1: 'House 5, Green Park',
                city: 'Delhi',
                state: 'Delhi',
                postalCode: '110002',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1b.id,
            email: `sneha_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
        });
        const c1bLogin = await customerPortalService.login({
            email: `sneha_${ts}@customerdomain.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1bToken = c1bLogin.accessToken;

        const reg2 = await authService.register({
            businessName: `Step4 Solar Org ${ts}`,
            ownerName: 'Solar Owner',
            email: `solar_owner_${ts}@step4test.com`,
            phone: '+919900010001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Arjun Patel',
                email: `arjun_${ts}@solarcust.com`,
                phone: '+919900010002',
                addressLine1: 'Plot 8, Solar Township',
                city: 'Pune',
                state: 'Maharashtra',
                postalCode: '411001',
                customerType: 'COMMERCIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `arjun_${ts}@solarcust.com`,
            password: 'CustomerPass123!',
        });
        const c2Login = await customerPortalService.login({
            email: `arjun_${ts}@solarcust.com`,
            password: 'CustomerPass123!',
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;

        org1Services = await customerPortalService.getServicesForCustomer(org1.id);
        const service1 = org1Services[0];

        let jobSeq = 0;
        const insertJob = async ({ organizationId, customerId, serviceId, technicianId = null, title, description, priority = 'MEDIUM', status = 'NEW', requestId = null }) => {
            jobSeq++;
            const year = new Date().getFullYear();
            const jobNumber = `JOB-${year}-TEST-${ts}-${jobSeq}`;
            const res = await query(
                `INSERT INTO jobs (organization_id, customer_id, service_id, technician_id, request_id, job_number, title, description, priority, status, created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
                 RETURNING *`,
                [organizationId, customerId, serviceId, technicianId, requestId, jobNumber, title, description || '', priority, status]
            );
            return res.rows[0];
        };

        jobNew = await insertJob({
            organizationId: org1.id,
            customerId: customer1.id,
            serviceId: service1.id,
            title: 'AC Installation Check',
            description: 'Check new AC installation at customer premises.',
            priority: 'HIGH',
            status: 'NEW',
        });

        jobAssigned = await insertJob({
            organizationId: org1.id,
            customerId: customer1.id,
            serviceId: service1.id,
            technicianId: techRow.rows[0].id,
            title: 'AC Filter Replacement',
            description: 'Replace AC filters on unit 2.',
            priority: 'MEDIUM',
            status: 'ASSIGNED',
        });

        jobCompleted = await insertJob({
            organizationId: org1.id,
            customerId: customer1.id,
            serviceId: service1.id,
            title: 'AC Annual Service',
            description: 'Annual maintenance completed.',
            priority: 'LOW',
            status: 'COMPLETED',
        });

        jobCancelled = await insertJob({
            organizationId: org1.id,
            customerId: customer1.id,
            serviceId: service1.id,
            title: 'AC Repair Cancelled',
            description: 'Customer cancelled the repair request.',
            priority: 'MEDIUM',
            status: 'CANCELLED',
        });

        jobForCustomer1b = await insertJob({
            organizationId: org1.id,
            customerId: customer1b.id,
            serviceId: service1.id,
            title: 'Sneha AC Checkup',
            priority: 'MEDIUM',
            status: 'NEW',
        });

        const org2Services = await customerPortalService.getServicesForCustomer(org2.id);
        jobOrg2 = await insertJob({
            organizationId: org2.id,
            customerId: customer2.id,
            serviceId: org2Services[0].id,
            title: 'Solar Panel Cleaning',
            priority: 'MEDIUM',
            status: 'NEW',
        });

        const srResult = await customerPortalService.createCustomerServiceRequest({
            organizationId: org1.id,
            customerId: customer1.id,
            data: {
                serviceId: service1.id,
                description: 'AC making noise, please check',
                serviceAddress: 'Flat 12, Sunrise Towers, Delhi',
            },
        });
        requestLinkedToJob = srResult;

        jobLinked = await insertJob({
            organizationId: org1.id,
            customerId: customer1.id,
            serviceId: service1.id,
            title: 'AC Noise Investigation',
            priority: 'HIGH',
            status: 'ASSIGNED',
            technicianId: techRow.rows[0].id,
            requestId: requestLinkedToJob.id,
        });
        await query(
            `UPDATE service_requests SET status = 'CONVERTED', updated_at = NOW() WHERE id = $1`,
            [requestLinkedToJob.id]
        );

    });

    after(async () => {
        try {
            if (org1?.id) await query('DELETE FROM organizations WHERE id = $1', [org1.id]);
            if (org2?.id) await query('DELETE FROM organizations WHERE id = $1', [org2.id]);
        } catch (e) { }
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. CUSTOMER can list own jobs via GET /api/v1/customer/jobs', async () => {
        const res = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200, 'Should return 200');
        assert.ok(Array.isArray(res.data?.data?.items), 'Should return items array');
        const items = res.data.data.items;
        assert.ok(items.length >= 1, 'Customer 1 must have at least 1 job');

        const jobIds = items.map((j) => j.id);
        assert.ok(jobIds.includes(jobNew.id), 'Customer 1 must see their NEW job');

        const sample = items[0];
        assert.equal(sample.internal_notes, undefined, 'internal_notes must not be exposed');
        assert.equal(sample.password_hash, undefined, 'password_hash must not be exposed');
    });

    test('2. CUSTOMER can get own job detail via GET /api/v1/customer/jobs/:id', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobNew.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200, 'Should return 200');
        const job = res.data?.data?.job;
        assert.ok(job, 'Should return job object');
        assert.equal(job.id, jobNew.id, 'Should return the correct job');
        assert.equal(job.job_number, jobNew.job_number);
        assert.equal(job.status, 'NEW');
        assert.equal(job.internal_notes, undefined);
    });

    test('3. Assigned job returns technician name and phone', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobAssigned.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const job = res.data?.data?.job;
        assert.ok(job.technician_name, 'Technician name should be present');
        assert.ok(job.technician_phone, 'Technician phone should be present');
        assert.equal(job.technician_email, undefined, 'Technician email must not be exposed to customer');
    });

    test('4. CUSTOMER cannot retrieve another customer\'s job (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobForCustomer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 404, 'Cross-customer job access must return 404');
    });

    test('5. CUSTOMER cannot retrieve a job from another organization (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobOrg2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 404, 'Cross-tenant job access must return 404');
    });

    test('6. customerId cannot be spoofed through query string', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs?customerId=${customer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const items = res.data?.data?.items || [];
        const ids = items.map((j) => j.id);
        assert.ok(!ids.includes(jobForCustomer1b.id), 'customer1b job must NOT appear');
    });

    test('7. OWNER (staff role) cannot use GET /api/v1/customer/jobs (403)', async () => {
        const res = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(res.status, 403, 'OWNER must be denied with 403');
    });

    test('8. ADMIN cannot use GET /api/v1/customer/jobs (403)', async () => {
        const res = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${adminToken1}` },
        });
        assert.equal(res.status, 403, 'ADMIN must be denied with 403');
    });

    test('9. DISPATCHER cannot use GET /api/v1/customer/jobs (403)', async () => {
        const res = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${dispatcherToken1}` },
        });
        assert.equal(res.status, 403, 'DISPATCHER must be denied with 403');
    });

    test('10. TECHNICIAN cannot use GET /api/v1/customer/jobs (403)', async () => {
        const res = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(res.status, 403, 'TECHNICIAN must be denied with 403');
    });

    test('11. Unauthenticated request returns 401', async () => {
        const listRes = await apiRequest('/api/v1/customer/jobs');
        const detailRes = await apiRequest(`/api/v1/customer/jobs/${jobNew.id}`);
        assert.equal(listRes.status, 401, 'Unauthenticated list must return 401');
        assert.equal(detailRes.status, 401, 'Unauthenticated detail must return 401');
    });

    test('12. Pagination works on GET /api/v1/customer/jobs', async () => {
        const res = await apiRequest('/api/v1/customer/jobs?page=1&limit=2', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const { items, pagination } = res.data.data;
        assert.ok(items.length <= 2, 'Should respect limit=2');
        assert.ok(pagination.page === 1, 'Page should be 1');
        assert.ok(typeof pagination.total === 'number', 'Total must be a number');
        assert.ok(pagination.totalPages >= 1);
    });

    test('13. Status filter: COMPLETED filter returns only completed jobs', async () => {
        const res = await apiRequest('/api/v1/customer/jobs?status=COMPLETED', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const items = res.data?.data?.items || [];
        assert.ok(items.length >= 1, 'Must return at least 1 completed job');
        for (const item of items) {
            assert.equal(item.status, 'COMPLETED', `All items must be COMPLETED, got ${item.status}`);
        }
    });

    test('13b. Status filter: ACTIVE group filter returns only active jobs', async () => {
        const res = await apiRequest('/api/v1/customer/jobs?status=ACTIVE', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const items = res.data?.data?.items || [];
        const ACTIVE_STATUSES = ['NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER'];
        for (const item of items) {
            assert.ok(ACTIVE_STATUSES.includes(item.status), `${item.status} is not an active status`);
        }
    });

    test('14. Search by job number returns the matching job', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs?search=${jobNew.job_number}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const items = res.data?.data?.items || [];
        assert.ok(items.length >= 1, 'Should find at least 1 result');
        assert.ok(
            items.some((j) => j.id === jobNew.id),
            'The searched job must appear in results'
        );
    });

    test('15. Linked job returns request_number and request_id', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobLinked.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const job = res.data?.data?.job;
        assert.ok(job.request_id, 'Linked job should have request_id');
        assert.ok(job.request_number, 'Linked job should include the request_number');
    });

    test('16. Technician assignment information is customer-safe (no technician email exposed)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobAssigned.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const job = res.data?.data?.job;
        assert.ok(job.technician_name, 'Technician name should be exposed');
        assert.equal(
            job.technician_email,
            undefined,
            'Technician email must not be exposed to customer'
        );
    });

    test('17. Unassigned job (no technician) is handled gracefully', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobNew.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const job = res.data?.data?.job;
        assert.equal(job.technician_id, null, 'Unassigned job should have null technician_id');
        assert.equal(job.technician_name, null, 'Unassigned job should have null technician_name');
    });

    test('18. All major job statuses (NEW, ASSIGNED, COMPLETED, CANCELLED) are returned correctly', async () => {
        const res = await apiRequest('/api/v1/customer/jobs?limit=50', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const items = res.data?.data?.items || [];
        const statuses = new Set(items.map((j) => j.status));
        assert.ok(statuses.has('NEW'), 'NEW status must be present');
        assert.ok(statuses.has('ASSIGNED'), 'ASSIGNED status must be present');
        assert.ok(statuses.has('COMPLETED'), 'COMPLETED status must be present');
        assert.ok(statuses.has('CANCELLED'), 'CANCELLED status must be present');
    });

    test('19. Completed job appears correctly in list and detail', async () => {
        const listRes = await apiRequest('/api/v1/customer/jobs?status=COMPLETED', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(listRes.status, 200);
        const items = listRes.data?.data?.items || [];
        assert.ok(items.some((j) => j.id === jobCompleted.id), 'Completed job must appear in COMPLETED filter');

        const detailRes = await apiRequest(`/api/v1/customer/jobs/${jobCompleted.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(detailRes.status, 200);
        assert.equal(detailRes.data?.data?.job?.status, 'COMPLETED');
    });

    test('20. Cancelled job appears correctly in list and detail', async () => {
        const listRes = await apiRequest('/api/v1/customer/jobs?status=CANCELLED', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(listRes.status, 200);
        const items = listRes.data?.data?.items || [];
        assert.ok(items.some((j) => j.id === jobCancelled.id), 'Cancelled job must appear in CANCELLED filter');

        const detailRes = await apiRequest(`/api/v1/customer/jobs/${jobCancelled.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(detailRes.status, 200);
        assert.equal(detailRes.data?.data?.job?.status, 'CANCELLED');
    });

    test('21. Customer A cannot see Customer B\'s job in same org (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobForCustomer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 404, 'Customer A must not see Customer B\'s job');
    });

    test('22. Customer A cannot see Customer C\'s job from another tenant (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobOrg2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 404, 'Cross-tenant job access must return 404');
    });

    test('23. Service Request → linked Job relationship is correctly returned', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobLinked.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        const job = res.data?.data?.job;
        assert.ok(job.request_id, 'Job must have a request_id');
        assert.ok(job.request_number, 'Job must include the request_number from the linked request');
        assert.equal(job.request_id, requestLinkedToJob.id, 'request_id must match the created request');
    });

    test('24. Existing Step 3 booking flow (POST /customer/service-requests) still works', async () => {
        const services = await customerPortalService.getServicesForCustomer(org1.id);
        const service = services[0];

        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                serviceId: service.id,
                description: 'Step 4 regression test booking — AC checkup needed',
                serviceAddress: 'Flat 12, Sunrise Towers, Delhi',
            },
        });
        assert.equal(res.status, 201, 'Customer booking (Step 3 API) must still return 201');
        assert.ok(res.data?.data?.request?.id, 'Should return the new request record');
        assert.equal(res.data?.data?.request?.source, 'CUSTOMER_PORTAL', 'Source must be CUSTOMER_PORTAL');
    });

    test('25. CUSTOMER cannot access staff GET /api/v1/jobs endpoint', async () => {
        const res = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 403, 'Staff job list must be 403 for customers');
    });

    test('25b. CUSTOMER cannot access staff GET /api/v1/jobs/:id endpoint', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobNew.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 403, 'Staff job detail must be 403 for customers');
    });
});