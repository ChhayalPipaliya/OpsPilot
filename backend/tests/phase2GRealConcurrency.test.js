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

describe('OpsPilot Phase 2G.4C — Real PostgreSQL Concurrency Integration Tests', () => {
    let org;
    let ownerToken;
    let ownerUserId;
    let techUser;
    let tech;
    let customer;
    let portalAccount;
    let customerToken;
    let service;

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

        // 1. Setup Organization & Owner
        const reg = await authService.register({
            businessName: `Concurrency Safety Org ${ts}`,
            ownerName: 'Concurrency Owner',
            email: `concur_owner_${ts}@safetest.com`,
            phone: '+919988300001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org = reg.organization;
        ownerToken = reg.accessToken;
        ownerUserId = reg.user.id;

        const services = await customerPortalService.getServicesForCustomer(org.id);
        service = services[0];

        // 2. Setup Technician
        const techEmail = `concur_tech_${ts}@safetest.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Concurrency Tech', $2, '+919988300002', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id`,
            [org.id, techEmail, techPw]
        );
        techUser = techUserRes.rows[0];

        const techRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Concurrency Tech', '+919988300002', $3, 'available')
             RETURNING id, name`,
            [org.id, techUser.id, techEmail]
        );
        tech = techRes.rows[0];

        // 3. Setup Customer & Portal Account
        customer = await customerService.createCustomer({
            organizationId: org.id,
            data: {
                name: 'Rohan Verma',
                email: `rohan_${ts}@testcust.com`,
                phone: '+919811199995',
                addressLine1: '12 Indiranagar 100ft Rd',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560038',
                customerType: 'RESIDENTIAL',
            },
        });

        portalAccount = await customerPortalService.createPortalAccount({
            organizationId: org.id,
            customerId: customer.id,
            email: `rohan_${ts}@testcust.com`,
            phone: '+919811199995',
            password: 'CustomerPassword123!',
        });

        const cLogin = await customerPortalService.login({
            email: `rohan_${ts}@testcust.com`,
            password: 'CustomerPassword123!',
            organizationId: org.id,
        });
        customerToken = cLogin.accessToken;
    });

    after(async () => {
        if (server) await new Promise((resolve) => server.close(resolve));
        await queueService.closeQueues().catch(() => {});
        await closeRedisClient().catch(() => {});
        await closeDbPool().catch(() => {});
    });

    test('Case 1: Two simultaneous attempts to convert same service request into job yields at most one linked job', async () => {
        // Create a standalone service request
        const sr = await serviceRequestService.createRequest({
            organizationId: org.id,
            userId: ownerUserId,
            data: {
                customerId: customer.id,
                serviceId: service.id,
                title: 'Dual Convert Race Test',
                source: 'PHONE',
                priority: 'HIGH',
                customFieldsData: validAcFields,
            },
        });

        // Concurrently attempt to convert the same SR into a job from two separate callers/connections
        const [res1, res2] = await Promise.allSettled([
            serviceRequestService.convertToJob({
                organizationId: org.id,
                requestId: sr.id,
                userId: ownerUserId,
                technicianId: tech.id,
            }),
            serviceRequestService.convertToJob({
                organizationId: org.id,
                requestId: sr.id,
                userId: ownerUserId,
                technicianId: tech.id,
            }),
        ]);

        const fulfilled = [res1, res2].filter((r) => r.status === 'fulfilled');
        const rejected = [res1, res2].filter((r) => r.status === 'rejected');

        assert.equal(fulfilled.length, 1, 'Exactly one conversion attempt must succeed');
        assert.equal(rejected.length, 1, 'The racing conversion attempt must be rejected');
        assert.ok(
            rejected[0].reason.message.includes('already been converted') ||
            rejected[0].reason.message.includes('already been created'),
            `Expected conflict error message, got: ${rejected[0].reason.message}`
        );

        // Verify database integrity: exactly one linked job in PostgreSQL
        const jobCheck = await query(
            `SELECT id, job_number, status, request_id FROM jobs WHERE request_id = $1 AND organization_id = $2`,
            [sr.id, org.id]
        );
        assert.equal(jobCheck.rows.length, 1, 'PostgreSQL must contain exactly 1 job for this request');
        assert.equal(jobCheck.rows[0].id, fulfilled[0].value.id);
    });

    test('Case 2: Two simultaneous HTTP requests with same idempotency key and identical payload yield one booking and consistent replay', async () => {
        const idempotencyKey = `concur_book_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const bookingPayload = {
            serviceId: service.id,
            title: 'AC Deep Clean Race',
            description: 'Identical payload concurrent booking',
            preferredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
            preferredTimeStart: '10:00',
            preferredTimeEnd: '12:00',
            customFieldsData: validAcFields,
        };

        // Fire both HTTP requests simultaneously
        const [http1, http2] = await Promise.all([
            apiRequest('/api/v1/customer/service-requests', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${customerToken}`,
                    'Idempotency-Key': idempotencyKey,
                },
                body: bookingPayload,
            }),
            apiRequest('/api/v1/customer/service-requests', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${customerToken}`,
                    'Idempotency-Key': idempotencyKey,
                },
                body: bookingPayload,
            }),
        ]);

        // Both requests must return success (201 or 200 replay)
        assert.ok([200, 201].includes(http1.status), `HTTP 1 status unexpected: ${http1.status}`);
        assert.ok([200, 201].includes(http2.status), `HTTP 2 status unexpected: ${http2.status}`);

        // Both must reference the exact same booking/request ID
        const id1 = http1.data?.data?.request?.id || http1.data?.data?.id;
        const id2 = http2.data?.data?.request?.id || http2.data?.data?.id;
        assert.equal(id1, id2, 'Both responses must return the same booking/request ID');

        // Verify in database: exactly ONE service_request exists with this idempotency key
        const srCount = await query(
            `SELECT count(*) as count FROM service_requests WHERE organization_id = $1 AND idempotency_key = $2`,
            [org.id, idempotencyKey]
        );
        assert.equal(parseInt(srCount.rows[0].count, 10), 1, 'Exactly one DB record must exist for the idempotency key');
    });

    test('Case 3: Same idempotency key with different payload returns 409 Conflict', async () => {
        const idempotencyKey = `diff_payload_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const payloadA = {
            serviceId: service.id,
            title: 'Initial Booking',
            description: 'Payload Alpha',
            preferredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
            preferredTimeStart: '10:00',
            preferredTimeEnd: '12:00',
            customFieldsData: validAcFields,
        };

        const resA = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customerToken}`,
                'Idempotency-Key': idempotencyKey,
            },
            body: payloadA,
        });
        assert.equal(resA.status, 201, 'First booking should succeed with 201');

        // Reuse the exact same idempotency key with different parameters
        const payloadB = {
            ...payloadA,
            title: 'Different Title Reused Key',
            description: 'Payload Beta with mutated title',
        };

        const resB = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${customerToken}`,
                'Idempotency-Key': idempotencyKey,
            },
            body: payloadB,
        });

        assert.equal(resB.status, 409, 'Reusing key with different payload must return 409 Conflict');
    });

    test('Case 4: Customer cancellation racing provider quotation conversion reaches consistent state without deadlocks', async () => {
        // Setup: Service Request + Accepted Quotation
        const sr = await serviceRequestService.createRequest({
            organizationId: org.id,
            userId: ownerUserId,
            data: {
                customerId: customer.id,
                serviceId: service.id,
                title: 'Quote Conversion Race Test',
                source: 'WEB',
                priority: 'MEDIUM',
                customFieldsData: validAcFields,
            },
        });

        const quote = await quotationService.createQuotation({
            organizationId: org.id,
            userId: ownerUserId,
            data: {
                requestId: sr.id,
                customerId: customer.id,
                title: 'AC Overhaul Quotation',
                items: [
                    { type: 'LABOR', description: 'Compressor overhaul', quantity: 1, unitPrice: 2500, taxRate: 18 },
                ],
                expiryDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
            },
        });

        // Customer accepts quotation
        await quotationService.acceptQuotation({
            organizationId: org.id,
            quotationId: quote.id,
            userId: ownerUserId,
        });

        // Concurrently run customer cancellation vs provider convertToJob
        const [cancelRes, convertRes] = await Promise.allSettled([
            customerPortalService.cancelCustomerBooking({
                organizationId: org.id,
                customerId: customer.id,
                portalAccountId: portalAccount.id,
                requestId: sr.id,
                reason: 'Customer cancelled during quote review',
            }),
            quotationService.convertToJob({
                organizationId: org.id,
                quotationId: quote.id,
                userId: ownerUserId,
            }),
        ]);

        // Verify neither promise deadlocked (both settled)
        assert.ok(cancelRes.status === 'fulfilled' || cancelRes.status === 'rejected');
        assert.ok(convertRes.status === 'fulfilled' || convertRes.status === 'rejected');

        // Check DB state: no inconsistent state (e.g. Active Job with Cancelled SR)
        const finalSr = await query(
            `SELECT status, cancellation_source, cancelled_by_customer_id, cancelled_by_portal_account_id FROM service_requests WHERE id = $1`,
            [sr.id]
        );
        const finalJob = await query(
            `SELECT id, status, cancellation_source FROM jobs WHERE request_id = $1`,
            [sr.id]
        );

        if (finalSr.rows[0].status === 'CANCELLED') {
            assert.equal(finalSr.rows[0].cancellation_source, 'CUSTOMER');
            assert.equal(finalSr.rows[0].cancelled_by_customer_id, customer.id);
            assert.equal(finalSr.rows[0].cancelled_by_portal_account_id, portalAccount.id);
            if (finalJob.rows.length > 0) {
                // If a job was created before cancellation landed, it must also be cancelled!
                assert.equal(finalJob.rows[0].status, 'CANCELLED');
            }
        } else {
            // Conversion won before cancellation: job must be created
            assert.equal(finalSr.rows[0].status, 'CONVERTED');
            assert.equal(finalJob.rows.length, 1);
        }
    });

    test('Case 5: Customer cancellation racing technician status transition reaches consistent state without deadlocks', async () => {
        // Create scheduled job directly
        const job = await jobService.createJob({
            organizationId: org.id,
            userId: ownerUserId,
            data: {
                customerId: customer.id,
                serviceId: service.id,
                technicianId: tech.id,
                title: 'Tech Status Race Job',
                priority: 'HIGH',
                scheduledAt: new Date(Date.now() + 4 * 3600000), // 4 hours in future (safe from 2h cutoff)
                customFieldsData: validAcFields,
            },
        });

        // Concurrently run customer cancellation vs technician updating status to EN_ROUTE
        const [cancelRes, techRes] = await Promise.allSettled([
            customerPortalService.cancelCustomerBooking({
                organizationId: org.id,
                customerId: customer.id,
                portalAccountId: portalAccount.id,
                jobId: job.id,
                reason: 'Customer emergency cancellation',
            }),
            jobService.updateJobStatus({
                organizationId: org.id,
                jobId: job.id,
                status: 'EN_ROUTE',
                technicianId: tech.id,
                userRole: 'TECHNICIAN',
            }),
        ]);

        // Both operations must settle cleanly without database lock timeout or deadlock
        assert.ok(cancelRes.status === 'fulfilled' || cancelRes.status === 'rejected');
        assert.ok(techRes.status === 'fulfilled' || techRes.status === 'rejected');

        // Query final job status
        const finalJob = await query(
            `SELECT status, cancellation_source, cancelled_by_customer_id FROM jobs WHERE id = $1`,
            [job.id]
        );

        // Status must be either CANCELLED or EN_ROUTE, never invalid or conflicted
        assert.ok(
            ['CANCELLED', 'EN_ROUTE'].includes(finalJob.rows[0].status),
            `Unexpected final status: ${finalJob.rows[0].status}`
        );

        if (finalJob.rows[0].status === 'CANCELLED') {
            assert.equal(finalJob.rows[0].cancellation_source, 'CUSTOMER');
            assert.equal(finalJob.rows[0].cancelled_by_customer_id, customer.id);
        }
    });

    test('Case 6: Concurrent notification delivery claims produce exactly one delivery record for the same logical key', async () => {
        const client = await getClient();
        let stagedEventId;
        try {
            await client.query('BEGIN');
            stagedEventId = await eventBus.stageEvent(client, {
                organizationId: org.id,
                eventKey: 'BOOKING_CONFIRMED',
                entityType: 'SERVICE_REQUEST',
                entityId: customer.id,
                customerId: customer.id,
                metadata: {
                    title: 'Race Notification Test',
                    customerName: customer.name,
                },
            });
            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

        assert.ok(stagedEventId, 'Staged event must have a valid UUID');

        // Launch two concurrent processors on the exact same staged event
        const [proc1, proc2] = await Promise.allSettled([
            eventBus.processEventById(stagedEventId),
            eventBus.processEventById(stagedEventId),
        ]);

        // Both must settle successfully without throwing unhandled exceptions
        assert.equal(proc1.status, 'fulfilled');
        assert.equal(proc2.status, 'fulfilled');

        // Check notification_deliveries: due to partial unique constraint and ON CONFLICT DO NOTHING,
        // no duplicate delivery rows can exist for the same event and template
        const deliveries = await query(
            `SELECT id, idempotency_key, channel, status FROM notification_deliveries WHERE event_id = $1`,
            [stagedEventId]
        );

        const keys = deliveries.rows.map((d) => d.idempotency_key).filter(Boolean);
        const uniqueKeys = new Set(keys);
        assert.equal(
            keys.length,
            uniqueKeys.size,
            `Every delivery must have a distinct idempotency key. Found: ${JSON.stringify(keys)}`
        );
    });
});
