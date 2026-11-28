const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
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

describe('OpsPilot Phase 2G.4H — Physical Database Constraints & Real Concurrency Suite', () => {
    let org1;
    let org2;
    let ownerToken1;
    let ownerUserId1;
    let customer1;
    let portalAccount1;
    let tech1;
    let service1;

    const validAcFields = {
        capacity_ton: 1.5,
        ac_type: 'Split AC',
        brand: 'Voltas',
        refrigerant_type: 'R32',
    };

    before(async () => {
        const ts = Date.now();

        // 1. Setup Org 1
        const reg1 = await authService.register({
            businessName: `Physical Constraint Org 1 ${ts}`,
            ownerName: 'Physical Owner 1',
            email: `physical_owner1_${ts}@safetest.com`,
            phone: '+919988500001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;
        ownerUserId1 = reg1.user.id;

        const services = await customerPortalService.getServicesForCustomer(org1.id);
        service1 = services[0];

        // 2. Setup Tech in Org 1
        const techEmail = `physical_tech1_${ts}@safetest.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Physical Tech 1', $2, '+919988500002', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id`,
            [org1.id, techEmail, techPw]
        );
        const techRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Physical Tech 1', '+919988500002', $3, 'available')
             RETURNING id, name`,
            [org1.id, techUserRes.rows[0].id, techEmail]
        );
        tech1 = techRes.rows[0];

        // 3. Setup Customer & Portal Account in Org 1
        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Kavita Iyer',
                email: `kavita_${ts}@testcust.com`,
                phone: '+919811199991',
                addressLine1: '88 Koramangala 4th Block',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560034',
                customerType: 'RESIDENTIAL',
            },
        });

        portalAccount1 = await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `kavita_${ts}@testcust.com`,
            phone: '+919811199991',
            password: 'CustomerPassword123!',
        });

        // 4. Setup Org 2 for tenant isolation checks
        const reg2 = await authService.register({
            businessName: `Physical Constraint Org 2 ${ts}`,
            ownerName: 'Physical Owner 2',
            email: `physical_owner2_${ts}@safetest.com`,
            phone: '+919988500003',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org2 = reg2.organization;
    });

    after(async () => {
        await queueService.closeQueues().catch(() => {});
        await closeRedisClient().catch(() => {});
        await closeDbPool().catch(() => {});
    });

    // -------------------------------------------------------------------------
    // Step 3A: Notification Idempotency Physical Constraint & Concurrency
    // -------------------------------------------------------------------------
    test('Step 3A.1: uq_notification_deliveries_idempotency physically rejects duplicate inserts with 23505', async () => {
        const idempotencyKey = `phys_notif_uniq_${Date.now()}`;

        // 1. Initial insert succeeds
        const res1 = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Test Recipient', 'pending_resolver', 'QUEUED', $2)
            RETURNING id`,
            [org1.id, idempotencyKey]
        );
        assert.ok(res1.rows[0]?.id, 'Initial insert must return valid ID');

        // 2. Duplicate insert with identical (organization_id, idempotency_key) must be physically rejected by PostgreSQL
        let caughtErr = null;
        try {
            await query(
                `INSERT INTO notification_deliveries (
                    organization_id, channel, recipient, provider, status, idempotency_key
                ) VALUES ($1, 'IN_APP', 'Duplicate Recipient', 'pending_resolver', 'QUEUED', $2)
                RETURNING id`,
                [org1.id, idempotencyKey]
            );
        } catch (err) {
            caughtErr = err;
        }

        assert.ok(caughtErr, 'Duplicate insert must throw an error');
        assert.equal(caughtErr.code, '23505', 'PostgreSQL error must be 23505 (unique_violation)');
        assert.ok(caughtErr.constraint?.includes('uq_notification_deliveries_idempotency'), 'Must violate uq_notification_deliveries_idempotency index');
    });

    test('Step 3A.2: Concurrent transactions attempting the same initial notification insert result in exactly 1 row', async () => {
        const idempotencyKey = `phys_notif_race_${Date.now()}`;

        const client1 = await getClient();
        const client2 = await getClient();

        try {
            await client1.query('BEGIN');
            await client2.query('BEGIN');

            const p1 = client1.query(
                `INSERT INTO notification_deliveries (
                    organization_id, channel, recipient, provider, status, idempotency_key
                ) VALUES ($1, 'IN_APP', 'Winner', 'pending_resolver', 'QUEUED', $2)
                ON CONFLICT (organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL
                DO UPDATE SET status = 'QUEUED' WHERE notification_deliveries.status = 'FAILED'
                RETURNING id`,
                [org1.id, idempotencyKey]
            ).then(async (res) => {
                await client1.query('COMMIT');
                return res;
            });

            const p2 = client2.query(
                `INSERT INTO notification_deliveries (
                    organization_id, channel, recipient, provider, status, idempotency_key
                ) VALUES ($1, 'IN_APP', 'Competitor', 'pending_resolver', 'QUEUED', $2)
                ON CONFLICT (organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL
                DO UPDATE SET status = 'QUEUED' WHERE notification_deliveries.status = 'FAILED'
                RETURNING id`,
                [org1.id, idempotencyKey]
            ).then(async (res) => {
                await client2.query('COMMIT');
                return res;
            });

            // Wait for both concurrent operations
            const [res1, res2] = await Promise.all([p1, p2]);

            // Winner returns row, loser returns 0 rows (deduplicated on conflict)
            const winner = res1.rows.length === 1 ? res1 : res2;
            const loser = res1.rows.length === 0 ? res1 : res2;

            assert.equal(winner.rows.length, 1, 'Winning transaction must return 1 delivery row');
            assert.equal(loser.rows.length, 0, 'Losing transaction must be safely deduplicated (0 rows)');

            // Verify PostgreSQL holds exactly 1 row
            const countRes = await query(
                `SELECT count(*) as count FROM notification_deliveries WHERE organization_id = $1 AND idempotency_key = $2`,
                [org1.id, idempotencyKey]
            );
            assert.equal(parseInt(countRes.rows[0].count, 10), 1, 'Exactly one delivery record must exist');
        } finally {
            client1.release();
            client2.release();
        }
    });

    // -------------------------------------------------------------------------
    // Step 3B: Job Request Uniqueness Physical Constraint & Invariant
    // -------------------------------------------------------------------------
    test('Step 3B.1: uq_jobs_request_id_unique physically rejects two jobs referencing the same request_id with 23505', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: ownerUserId1,
            data: {
                customerId: customer1.id,
                serviceId: service1.id,
                title: 'Job Uniqueness Test',
                source: 'PHONE',
                priority: 'HIGH',
                customFieldsData: validAcFields,
            },
        });

        // 1. First job insert succeeds
        const jobRes1 = await query(
            `INSERT INTO jobs (
                organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'JOB-UNIQ-001', 'NEW', 'First Job', NOW(), NOW())
            RETURNING id`,
            [org1.id, sr.id, customer1.id, service1.id]
        );
        assert.ok(jobRes1.rows[0]?.id);

        // 2. Competing job insert referencing same request_id must be physically rejected with 23505
        let caughtErr = null;
        try {
            await query(
                `INSERT INTO jobs (
                    organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, 'JOB-UNIQ-002', 'NEW', 'Competing Job', NOW(), NOW())
                RETURNING id`,
                [org1.id, sr.id, customer1.id, service1.id]
            );
        } catch (err) {
            caughtErr = err;
        }

        assert.ok(caughtErr, 'Duplicate job insert for same request_id must fail');
        assert.equal(caughtErr.code, '23505', 'PostgreSQL error code must be 23505');
        assert.ok(caughtErr.constraint?.includes('uq_jobs_request_id_unique'), 'Must violate uq_jobs_request_id_unique');
    });

    test('Step 3B.2: Direct dispatcher jobs with request_id IS NULL remain supported without constraint conflicts', async () => {
        const directJob1 = await query(
            `INSERT INTO jobs (
                organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
            ) VALUES ($1, NULL, $2, $3, 'DIR-JOB-001', 'NEW', 'Direct Dispatcher Job 1', NOW(), NOW())
            RETURNING id`,
            [org1.id, customer1.id, service1.id]
        );

        const directJob2 = await query(
            `INSERT INTO jobs (
                organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
            ) VALUES ($1, NULL, $2, $3, 'DIR-JOB-002', 'NEW', 'Direct Dispatcher Job 2', NOW(), NOW())
            RETURNING id`,
            [org1.id, customer1.id, service1.id]
        );

        assert.ok(directJob1.rows[0]?.id);
        assert.ok(directJob2.rows[0]?.id);
        assert.notEqual(directJob1.rows[0].id, directJob2.rows[0].id);
    });

    test('Step 3B.3: Invariant holds: at most one job EVER per service request, even when the existing job is CANCELLED', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: ownerUserId1,
            data: {
                customerId: customer1.id,
                serviceId: service1.id,
                title: 'Cancelled Invariant Test',
                source: 'PHONE',
                priority: 'LOW',
                customFieldsData: validAcFields,
            },
        });

        // 1. Create and immediately cancel a job
        const jobRes = await query(
            `INSERT INTO jobs (
                organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'JOB-CANCEL-001', 'CANCELLED', 'Historical Cancelled Job', NOW(), NOW())
            RETURNING id, status`,
            [org1.id, sr.id, customer1.id, service1.id]
        );
        assert.equal(jobRes.rows[0].status, 'CANCELLED');

        // 2. Attempting to create a second replacement job for the same request_id must be rejected
        let caughtErr = null;
        try {
            await query(
                `INSERT INTO jobs (
                    organization_id, request_id, customer_id, service_id, job_number, status, title, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, 'JOB-REPLACE-002', 'NEW', 'Replacement Job', NOW(), NOW())
                RETURNING id`,
                [org1.id, sr.id, customer1.id, service1.id]
            );
        } catch (err) {
            caughtErr = err;
        }

        assert.ok(caughtErr, 'Replacement job for same request_id must be rejected');
        assert.equal(caughtErr.code, '23505', 'Physical index uq_jobs_request_id_unique must reject second job');
    });

    // -------------------------------------------------------------------------
    // Step 3C: Cancellation Actor Foreign Keys Physical Verification
    // -------------------------------------------------------------------------
    test('Step 3C.1: Valid actor foreign keys succeed on both jobs and service_requests', async () => {
        // Test valid user_id on service_requests
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: ownerUserId1,
            data: {
                customerId: customer1.id,
                serviceId: service1.id,
                title: 'Valid FK Test',
                source: 'PHONE',
                priority: 'LOW',
                customFieldsData: validAcFields,
            },
        });

        const srUpdate = await query(
            `UPDATE service_requests
             SET status = 'CANCELLED',
                 cancellation_source = 'PROVIDER',
                 cancellation_reason = 'Customer requested cancellation',
                 cancelled_by_user_id = $1,
                 cancelled_by_customer_id = $2,
                 cancelled_by_portal_account_id = $3,
                 cancelled_at = CURRENT_TIMESTAMP
             WHERE id = $4
             RETURNING id, status, cancelled_by_user_id, cancelled_by_customer_id, cancelled_by_portal_account_id`,
            [ownerUserId1, customer1.id, portalAccount1.id, sr.id]
        );

        assert.equal(srUpdate.rows[0].status, 'CANCELLED');
        assert.equal(srUpdate.rows[0].cancelled_by_user_id, ownerUserId1);
        assert.equal(srUpdate.rows[0].cancelled_by_customer_id, customer1.id);
        assert.equal(srUpdate.rows[0].cancelled_by_portal_account_id, portalAccount1.id);

        // Test valid customer_id on jobs
        const jobRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, service_id, job_number, status, title, created_at, updated_at
            ) VALUES ($1, $2, $3, 'ACTOR-FK-JOB-001', 'NEW', 'Actor FK Job', NOW(), NOW())
            RETURNING id`,
            [org1.id, customer1.id, service1.id]
        );

        const jobUpdate = await query(
            `UPDATE jobs
             SET status = 'CANCELLED',
                 cancellation_source = 'CUSTOMER',
                 cancellation_reason = 'Schedule conflict',
                 cancelled_by_user_id = $1,
                 cancelled_by_customer_id = $2,
                 cancelled_by_portal_account_id = $3,
                 cancelled_at = CURRENT_TIMESTAMP
             WHERE id = $4
             RETURNING id, status, cancelled_by_user_id, cancelled_by_customer_id, cancelled_by_portal_account_id`,
            [ownerUserId1, customer1.id, portalAccount1.id, jobRes.rows[0].id]
        );

        assert.equal(jobUpdate.rows[0].status, 'CANCELLED');
        assert.equal(jobUpdate.rows[0].cancelled_by_user_id, ownerUserId1);
        assert.equal(jobUpdate.rows[0].cancelled_by_customer_id, customer1.id);
        assert.equal(jobUpdate.rows[0].cancelled_by_portal_account_id, portalAccount1.id);
    });

    test('Step 3C.2: Invalid UUID references are physically rejected with 23503 (foreign_key_violation)', async () => {
        const fakeUserId = '00000000-0000-0000-0000-000000000099';
        const fakeCustomerId = '00000000-0000-0000-0000-000000000088';
        const fakePortalId = '00000000-0000-0000-0000-000000000077';

        // 1. Invalid cancelled_by_user_id on service_requests
        let userErr = null;
        try {
            await query(
                `INSERT INTO service_requests (
                    organization_id, customer_id, service_id, request_number, status, title, cancelled_by_user_id
                ) VALUES ($1, $2, $3, 'SR-FK-FAIL-01', 'CANCELLED', 'Fake User FK', $4)`,
                [org1.id, customer1.id, service1.id, fakeUserId]
            );
        } catch (e) {
            userErr = e;
        }
        assert.ok(userErr, 'Invalid user FK must fail');
        assert.equal(userErr.code, '23503', 'Must throw 23503 for invalid user FK');

        // 2. Invalid cancelled_by_customer_id on jobs
        let custErr = null;
        try {
            await query(
                `INSERT INTO jobs (
                    organization_id, customer_id, service_id, job_number, status, title, cancelled_by_customer_id
                ) VALUES ($1, $2, $3, 'JOB-FK-FAIL-01', 'CANCELLED', 'Fake Cust FK', $4)`,
                [org1.id, customer1.id, service1.id, fakeCustomerId]
            );
        } catch (e) {
            custErr = e;
        }
        assert.ok(custErr, 'Invalid customer FK must fail');
        assert.equal(custErr.code, '23503', 'Must throw 23503 for invalid customer FK');

        // 3. Invalid cancelled_by_portal_account_id on jobs
        let portalErr = null;
        try {
            await query(
                `INSERT INTO jobs (
                    organization_id, customer_id, service_id, job_number, status, title, cancelled_by_portal_account_id
                ) VALUES ($1, $2, $3, 'JOB-FK-FAIL-02', 'CANCELLED', 'Fake Portal FK', $4)`,
                [org1.id, customer1.id, service1.id, fakePortalId]
            );
        } catch (e) {
            portalErr = e;
        }
        assert.ok(portalErr, 'Invalid portal account FK must fail');
        assert.equal(portalErr.code, '23503', 'Must throw 23503 for invalid portal account FK');
    });

    test('Step 3C.3: Nullable actor columns succeed when actor is legitimately unavailable', async () => {
        const jobRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, service_id, job_number, status, title,
                cancellation_source, cancellation_reason, cancelled_by,
                cancelled_by_user_id, cancelled_by_customer_id, cancelled_by_portal_account_id,
                cancelled_at, created_at, updated_at
            ) VALUES ($1, $2, $3, 'JOB-NULL-ACTOR-01', 'CANCELLED', 'System Cancelled Job',
                'SYSTEM', 'Automated cleanup', NULL, NULL, NULL, NULL, NOW(), NOW(), NOW())
            RETURNING id, status, cancelled_by_user_id, cancelled_by_customer_id`,
            [org1.id, customer1.id, service1.id]
        );

        assert.equal(jobRes.rows[0].status, 'CANCELLED');
        assert.equal(jobRes.rows[0].cancelled_by_user_id, null);
        assert.equal(jobRes.rows[0].cancelled_by_customer_id, null);
    });

    // -------------------------------------------------------------------------
    // Step 3D: Application Booking, Retry and Isolation Behavior under Migration 016
    // -------------------------------------------------------------------------
    test('Step 3D.1: Retrying a FAILED notification updates in-place without duplicate rows under real index', async () => {
        const tmplRes = await query(
            `SELECT id, key, channel FROM notification_templates
             WHERE (organization_id = $1 OR organization_id IS NULL)
               AND key = 'JOB_SCHEDULED' AND channel = 'IN_APP'
             LIMIT 1`,
            [org1.id]
        );
        const template = tmplRes.rows[0];
        const idempotencyKey = `${org1.id}_JOB_SCHEDULED_SERVICE_REQUEST_${customer1.id}_IN_APP_${template.id}`;

        // 1. Insert FAILED delivery
        const insertRes = await query(
            `INSERT INTO notification_deliveries (
                organization_id, template_id, channel, recipient, provider, status,
                attempt_count, failure_code, failure_message, idempotency_key
            ) VALUES ($1, $2, $3, 'Test Recipient', 'pending_resolver', 'FAILED',
                3, 'MAX_RETRIES_EXCEEDED', 'Provider offline', $4)
            RETURNING id, status`,
            [org1.id, template.id, template.channel, idempotencyKey]
        );
        const originalId = insertRes.rows[0].id;

        // 2. Stage event
        const client = await getClient();
        let eventId;
        try {
            await client.query('BEGIN');
            eventId = await eventBus.stageEvent(client, {
                organizationId: org1.id,
                eventKey: 'JOB_SCHEDULED',
                entityType: 'SERVICE_REQUEST',
                entityId: customer1.id,
                customerId: customer1.id,
                metadata: { title: 'Post-016 Retry Test' },
            });
            await client.query('COMMIT');
        } finally {
            client.release();
        }

        // 3. Process event through eventBus (which will use ON CONFLICT ... DO UPDATE ... WHERE status = 'FAILED')
        await eventBus.processEventById(eventId);

        // 4. Verify existing row updated in place and no duplicate row exists
        const checkRes = await query(
            `SELECT id, status, attempt_count FROM notification_deliveries
             WHERE organization_id = $1 AND idempotency_key = $2`,
            [org1.id, idempotencyKey]
        );

        assert.equal(checkRes.rows.length, 1, 'Exactly one delivery record must exist');
        assert.equal(checkRes.rows[0].id, originalId, 'Must update the exact same logical delivery row');
        assert.equal(checkRes.rows[0].status, 'QUEUED', 'Status must be reset to QUEUED');
        assert.equal(checkRes.rows[0].attempt_count, 0, 'Attempt count must be reset to 0');
    });

    test('Step 3D.2: Active PROCESSING delivery is immune to reset by concurrent re-emission under real index', async () => {
        const tmplRes = await query(
            `SELECT id, key, channel FROM notification_templates
             WHERE (organization_id = $1 OR organization_id IS NULL)
               AND key = 'JOB_SCHEDULED' AND channel = 'IN_APP'
             LIMIT 1`,
            [org1.id]
        );
        const template = tmplRes.rows[0];
        const entityId2 = service1.id;
        const idempotencyKey = `${org1.id}_JOB_SCHEDULED_SERVICE_REQUEST_${entityId2}_IN_APP_${template.id}`;

        // 1. Insert a delivery in PROCESSING state
        const insertRes = await query(
            `INSERT INTO notification_deliveries (
                organization_id, template_id, channel, recipient, provider, status,
                attempt_count, idempotency_key
            ) VALUES ($1, $2, $3, 'Active User', 'pending_resolver', 'PROCESSING', 1, $4)
            RETURNING id, status`,
            [org1.id, template.id, template.channel, idempotencyKey]
        );
        const deliveryId = insertRes.rows[0].id;

        // 2. Stage new event with identical key
        const client = await getClient();
        let eventId;
        try {
            await client.query('BEGIN');
            eventId = await eventBus.stageEvent(client, {
                organizationId: org1.id,
                eventKey: 'JOB_SCHEDULED',
                entityType: 'SERVICE_REQUEST',
                entityId: entityId2,
                customerId: customer1.id,
                metadata: { title: 'Processing Immunity' },
            });
            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

        // 3. Process re-emitted event
        await eventBus.processEventById(eventId);

        // 4. Verify status remained PROCESSING
        const checkRes = await query(
            `SELECT status, attempt_count FROM notification_deliveries WHERE id = $1`,
            [deliveryId]
        );
        assert.equal(checkRes.rows[0].status, 'PROCESSING', 'Delivery in PROCESSING must remain in PROCESSING');
        assert.equal(checkRes.rows[0].attempt_count, 1, 'Attempt count must not be reset');
    });

    test('Step 3D.3: Tenant isolation: identical idempotency keys across organizations create distinct deliveries', async () => {
        const sharedKey = `shared_tenant_key_${Date.now()}`;

        const del1 = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Org 1 User', 'pending_resolver', 'QUEUED', $2)
            RETURNING id, organization_id`,
            [org1.id, sharedKey]
        );

        const del2 = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Org 2 User', 'pending_resolver', 'QUEUED', $2)
            RETURNING id, organization_id`,
            [org2.id, sharedKey]
        );

        assert.notEqual(del1.rows[0].id, del2.rows[0].id);
        assert.equal(del1.rows[0].organization_id, org1.id);
        assert.equal(del2.rows[0].organization_id, org2.id);

        const countOrg1 = await query(
            `SELECT count(*) as count FROM notification_deliveries WHERE organization_id = $1 AND idempotency_key = $2`,
            [org1.id, sharedKey]
        );
        const countOrg2 = await query(
            `SELECT count(*) as count FROM notification_deliveries WHERE organization_id = $1 AND idempotency_key = $2`,
            [org2.id, sharedKey]
        );

        assert.equal(parseInt(countOrg1.rows[0].count, 10), 1);
        assert.equal(parseInt(countOrg2.rows[0].count, 10), 1);
    });
});
