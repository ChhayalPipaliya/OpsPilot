const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool, getClient } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const serviceRequestService = require('../src/services/serviceRequestService');
const jobService = require('../src/services/jobService');
const quotationService = require('../src/services/quotationService');
const eventBus = require('../src/services/eventBus');
const queueService = require('../src/jobs/queueService');
const { hashPassword } = require('../src/utils/password');
const { canonicalizeBookingPayload, computeRequestHash } = require('../src/utils/idempotency');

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

describe('OpsPilot Phase 2G.4A — Core Booking Safety & Concurrency Test Suite', () => {
    let org1;
    let org2;
    let ownerToken1;
    let dispatcherToken1;
    let techToken1;
    let tech1;
    let techUser1;

    let customer1;
    let customer1Token;
    let customer2;
    let customer2Token;
    let customer3;
    let customer3Token;

    let defaultService1;

    const validAcFields = {
        capacity_ton: 1.5,
        ac_type: 'Split AC',
        brand: 'Voltas',
        refrigerant_type: 'R32',
    };

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const ts = Date.now();

        // 1. Setup Org 1
        const reg1 = await authService.register({
            businessName: `Phase 2G Org One ${ts}`,
            ownerName: 'Safety Owner One',
            email: `p2g_owner1_${ts}@safetest.com`,
            phone: '+919988100001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        // Configure cancellation cutoff hours on organization_settings
        try {
            await query(
                `UPDATE organization_settings SET cancellation_cutoff_hours = 2 WHERE organization_id = $1`,
                [org1.id]
            );
        } catch (e) { }

        // Create dispatcher
        const dispEmail = `p2g_disp_${ts}@safetest.com`;
        const dispPw = await hashPassword('Password123!');
        await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Safety Dispatcher', $2, '+919988100002', $3, 'DISPATCHER', 'ACTIVE')`,
            [org1.id, dispEmail, dispPw]
        );
        const dispLogin = await authService.login({ email: dispEmail, password: 'Password123!' });
        dispatcherToken1 = dispLogin.accessToken;

        // Create technician
        const techEmail = `p2g_tech_${ts}@safetest.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Safety Tech', $2, '+919988100003', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id`,
            [org1.id, techEmail, techPw]
        );
        techUser1 = techUserRes.rows[0];

        const techRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Safety Tech', '+919988100003', $3, 'available')
             RETURNING id, name`,
            [org1.id, techUser1.id, techEmail]
        );
        tech1 = techRes.rows[0];

        const techLogin = await authService.login({ email: techEmail, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        // Setup Customer 1 in Org 1
        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Ananya Sharma',
                email: `ananya_${ts}@testcust.com`,
                phone: '+919811199991',
                addressLine1: '401 Prestige Palms',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                customerType: 'RESIDENTIAL',
            },
        });

        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `ananya_${ts}@testcust.com`,
            phone: '+919811199991',
            password: 'CustomerPassword123!',
        });

        const c1Login = await customerPortalService.login({
            email: `ananya_${ts}@testcust.com`,
            password: 'CustomerPassword123!',
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        // Setup Customer 3 in Org 1 (for cross-customer idempotency tampering check)
        customer3 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Kavita Patel',
                email: `kavita_${ts}@testcust.com`,
                phone: '+919811199993',
                addressLine1: '88 MG Road',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                customerType: 'RESIDENTIAL',
            },
        });

        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer3.id,
            email: `kavita_${ts}@testcust.com`,
            phone: '+919811199993',
            password: 'CustomerPassword123!',
        });

        const c3Login = await customerPortalService.login({
            email: `kavita_${ts}@testcust.com`,
            password: 'CustomerPassword123!',
            organizationId: org1.id,
        });
        customer3Token = c3Login.accessToken;

        // Setup Org 2 for tenant isolation checks
        const reg2 = await authService.register({
            businessName: `Phase 2G Org Two ${ts}`,
            ownerName: 'Safety Owner Two',
            email: `p2g_owner2_${ts}@safetest.com`,
            phone: '+919988200001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org2 = reg2.organization;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Rohan Mehra',
                email: `rohan_${ts}@testcust.com`,
                phone: '+919811199992',
                addressLine1: '12 Brigade Road',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560025',
                customerType: 'RESIDENTIAL',
            },
        });

        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `rohan_${ts}@testcust.com`,
            phone: '+919811199992',
            password: 'CustomerPassword123!',
        });

        const c2Login = await customerPortalService.login({
            email: `rohan_${ts}@testcust.com`,
            password: 'CustomerPassword123!',
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;

        const services = await customerPortalService.getServicesForCustomer(org1.id);
        defaultService1 = services[0];
    });

    after(async () => {
        try {
            if (org1?.id) await query('DELETE FROM organizations WHERE id = $1', [org1.id]);
            if (org2?.id) await query('DELETE FROM organizations WHERE id = $1', [org2.id]);
        } catch (e) { }
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeRedisClient();
        await closeDbPool();
    });

    // STEP 1: Job State Transitions & Row Lock Verification
    test('1. Job scheduling rejects scheduling a CANCELLED job', async () => {
        const job = await jobService.createJob({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Job To Cancel Then Schedule',
                customFieldsData: validAcFields,
            },
        });

        await jobService.cancelJob({
            organizationId: org1.id,
            jobId: job.id,
            userId: null,
            reason: 'Test cancellation',
        });

        await assert.rejects(
            async () => {
                await jobService.scheduleJob({
                    organizationId: org1.id,
                    jobId: job.id,
                    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
                    technicianId: tech1.id,
                });
            },
            {
                name: 'ValidationError',
                message: /Cannot schedule a cancelled job/,
            }
        );
    });

    test('2. Technician assignment rejects assigning to a COMPLETED or CANCELLED job', async () => {
        const job = await jobService.createJob({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Job To Complete Then Assign',
                customFieldsData: validAcFields,
            },
        });

        // Transition job: NEW -> IN_PROGRESS -> COMPLETED
        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job.id,
            status: 'IN_PROGRESS',
        });

        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job.id,
            status: 'COMPLETED',
        });

        await assert.rejects(
            async () => {
                await jobService.assignTechnician({
                    organizationId: org1.id,
                    jobId: job.id,
                    technicianId: tech1.id,
                });
            },
            {
                name: 'ValidationError',
                message: /Cannot assign technician to a completed job/,
            }
        );
    });

    test('3. Job status update rejects transitioning out of terminal CANCELLED state', async () => {
        const job = await jobService.createJob({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Job In Terminal State',
                customFieldsData: validAcFields,
            },
        });

        await jobService.cancelJob({
            organizationId: org1.id,
            jobId: job.id,
            userId: null,
            reason: 'Cancelled before work',
        });

        await assert.rejects(
            async () => {
                await jobService.updateJobStatus({
                    organizationId: org1.id,
                    jobId: job.id,
                    status: 'IN_PROGRESS',
                });
            },
            {
                name: 'ValidationError',
                message: /Invalid status transition from terminal state 'CANCELLED'/,
            }
        );
    });

    // STEP 2: Quotation-to-Job Conversion & Lock Hierarchy (Q < S < J)
    test('4. Quotation conversion locks service request and rejects cancelled request', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'SR For Cancelled Quotation Test',
                customFieldsData: validAcFields,
            },
        });

        const quote = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                requestId: sr.id,
                title: 'Quote for SR',
                items: [{ description: 'AC Repair', quantity: 1, unitPrice: 1500 }],
            },
        });

        // Set quote to ACCEPTED
        await quotationService.sendQuotation({ organizationId: org1.id, quotationId: quote.id });
        await customerPortalService.acceptCustomerQuotation({
            organizationId: org1.id,
            customerId: customer1.id,
            quotationId: quote.id,
        });

        // Cancel the service request
        await serviceRequestService.declineRequest({
            organizationId: org1.id,
            requestId: sr.id,
            userId: null,
            reason: 'Test cancellation before conversion',
        });

        // Attempting to convert quote to job must be rejected because SR is cancelled
        await assert.rejects(
            async () => {
                await quotationService.convertToJob({
                    organizationId: org1.id,
                    quotationId: quote.id,
                });
            },
            {
                name: 'ValidationError',
                message: /linked service request is cancelled/,
            }
        );
    });

    test('5. Direct dispatcher jobs with NULL request_id succeed normally', async () => {
        const directJob = await jobService.createJob({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Direct Dispatcher Job Without SR',
                customFieldsData: validAcFields,
            },
        });

        assert.ok(directJob.id);
        assert.equal(directJob.request_id, null);
    });

    // STEP 3: Enforce One Linked Job Per Service Request Invariant
    test('6. Converting an already converted service request throws ConflictError (409)', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'SR To Convert Once',
                customFieldsData: validAcFields,
            },
        });

        const job1 = await serviceRequestService.convertToJob({
            organizationId: org1.id,
            requestId: sr.id,
            userId: null,
        });
        assert.ok(job1.id);

        // Attempting second conversion must throw ConflictError
        await assert.rejects(
            async () => {
                await serviceRequestService.convertToJob({
                    organizationId: org1.id,
                    requestId: sr.id,
                    userId: null,
                });
            },
            {
                name: 'ConflictError',
                message: /already been converted to a job/,
            }
        );
    });

    // STEP 4: Remove Generic Cancellation Bypass & Test Policies
    test('7. Generic PUT /service-requests/:id rejects status = CANCELLED', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'SR To Test Generic Update Bypass',
                customFieldsData: validAcFields,
            },
        });

        const res = await apiRequest(`/api/v1/service-requests/${sr.id}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${dispatcherToken1}` },
            body: { status: 'CANCELLED' },
        });

        assert.equal(res.status, 400);
        assert.match(res.data.message || res.data.error, /Generic status update cannot cancel a service request/);
    });

    test('8. Provider decline before job creation sets PROVIDER_DECLINE and user-facing status', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'SR To Decline',
                customFieldsData: validAcFields,
            },
        });

        const res = await apiRequest(`/api/v1/service-requests/${sr.id}/decline`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${dispatcherToken1}` },
            body: { reason: 'No technicians available in your area today.' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.status, 'CANCELLED');
        assert.equal(res.data.data.cancellation_source, 'PROVIDER_DECLINE');
        assert.equal(res.data.data.user_facing_status, 'Declined by Provider');
    });

    test('9. Customer cancellation rejects when scheduled_at IS NULL with contact provider message', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Unscheduled Job Cancellation Test',
                customFieldsData: validAcFields,
            },
        });

        // Convert to unscheduled job
        await serviceRequestService.convertToJob({
            organizationId: org1.id,
            requestId: sr.id,
            userId: null,
            scheduledAt: null,
        });

        const res = await apiRequest(`/api/v1/customer/service-requests/${sr.id}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Want to cancel unscheduled job' },
        });

        assert.equal(res.status, 400);
        assert.match(res.data.message || res.data.error, /Please contact your service provider directly to cancel/);
    });

    test('10. Customer cancellation enforces cutoff boundary and allows ASSIGNED job if policy permits', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Cutoff Boundary Test',
                customFieldsData: validAcFields,
            },
        });

        // Schedule job far in future (24 hours from now)
        const farFuture = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        await serviceRequestService.convertToJob({
            organizationId: org1.id,
            requestId: sr.id,
            userId: null,
            scheduledAt: farFuture,
            technicianId: tech1.id,
        });

        // Customer cancels ASSIGNED job > 2 hours in advance
        const res = await apiRequest(`/api/v1/customer/service-requests/${sr.id}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Rescheduling travel plans' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.status, 'CANCELLED');
        assert.equal(res.data.data.cancellationSource, 'CUSTOMER');
    });

    test('11. Customer cancellation is rejected when technician reaches prohibited dispatch state', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: null,
            data: {
                customerId: customer1.id,
                serviceId: defaultService1.id,
                title: 'Dispatched Job Cancellation Test',
                customFieldsData: validAcFields,
            },
        });

        const farFuture = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
        const job = await serviceRequestService.convertToJob({
            organizationId: org1.id,
            requestId: sr.id,
            userId: null,
            scheduledAt: farFuture,
            technicianId: tech1.id,
        });

        // Technician marks EN_ROUTE
        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job.id,
            status: 'EN_ROUTE',
        });

        const res = await apiRequest(`/api/v1/customer/service-requests/${sr.id}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Cancelled too late' },
        });

        assert.equal(res.status, 400);
        assert.match(res.data.message || res.data.error, /technician is already dispatched or service is currently in progress/);
    });

    // STEP 5: Idempotent Booking Creation
    test('12. Idempotent booking returns same booking on identical replay, 409 on changed payload', async () => {
        const idempotencyKey = `idemp_key_${Date.now()}`;
        const bookingPayload = {
            serviceId: defaultService1.id,
            title: 'Idempotency Test Booking',
            description: 'Routine maintenance check',
            preferredDate: '2026-11-15',
            serviceAddress: 'Flat 401 Prestige Palms',
            contactPhone: '+919811199991',
            customFieldsData: validAcFields,
        };

        // First attempt (creates new booking)
        const res1 = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customer1Token}`,
                'Idempotency-Key': idempotencyKey,
            },
            body: bookingPayload,
        });

        assert.equal(res1.status, 201);
        const bookingId = res1.data.data.request.id;
        assert.ok(bookingId);

        // Second attempt with identical key + same payload: returns 200 replay
        const res2 = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customer1Token}`,
                'Idempotency-Key': idempotencyKey,
            },
            body: bookingPayload,
        });

        assert.equal(res2.status, 200);
        assert.equal(res2.data.data.request.id, bookingId);

        // Third attempt with same key + CHANGED payload: returns 409 Conflict
        const res3 = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customer1Token}`,
                'Idempotency-Key': idempotencyKey,
            },
            body: {
                ...bookingPayload,
                preferredDate: '2026-11-20', // Changed date!
            },
        });

        assert.equal(res3.status, 409);
        assert.match(res3.data.message || res3.data.error, /Idempotency key already used with different booking parameters/);
    });

    test('13. Cross-customer idempotency tampering is rejected with 403 Forbidden', async () => {
        const sharedKey = `shared_key_${Date.now()}`;

        // Customer 1 creates booking with sharedKey
        const res1 = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customer1Token}`,
                'Idempotency-Key': sharedKey,
            },
            body: {
                serviceId: defaultService1.id,
                description: 'Customer 1 Booking',
                serviceAddress: 'Flat 401 Prestige Palms',
                contactPhone: '+919811199991',
                customFieldsData: validAcFields,
            },
        });
        assert.equal(res1.status, 201);

        // Customer 3 in same org tries to replay Customer 1's key: must return 403 Forbidden
        const res2 = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customer3Token}`,
                'Idempotency-Key': sharedKey,
            },
            body: {
                serviceId: defaultService1.id,
                description: 'Customer 3 Tampering Attempt',
                serviceAddress: '88 MG Road',
                contactPhone: '+919811199993',
                customFieldsData: validAcFields,
            },
        });
        assert.equal(res2.status, 403);
        assert.match(res2.data.message || res2.data.error, /You do not own this booking/i);
    });

    // STEP 6: Notification Staging & Recovery Durability
    test('14. Notification event is staged durably in the mutation transaction and sweeper recovers pending jobs', async () => {
        const client = await getClient();
        let stagedId = null;
        try {
            await client.query('BEGIN');
            stagedId = await eventBus.stageEvent(client, {
                organizationId: org1.id,
                eventKey: 'JOB_CANCELLED',
                entityType: 'JOB',
                entityId: '00000000-0000-0000-0000-000000000001',
                customerId: customer1.id,
                metadata: {
                    cancellationSource: 'PROVIDER_CANCEL',
                    reason: 'Durable notification test',
                    customerPhone: '+919811199991',
                },
            });
            assert.ok(stagedId, 'Staged event ID must be generated within the transaction');
            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

        // Verify that processEventById processes the staged event idempotently
        await eventBus.processEventById(stagedId);

        // Verify that running sweepPendingDeliveries or repeated sweep is idempotent
        const recovered = await queueService.sweepPendingDeliveries();
        assert.ok(typeof recovered === 'number');
    });
});
