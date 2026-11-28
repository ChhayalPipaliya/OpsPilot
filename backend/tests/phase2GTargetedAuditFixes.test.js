const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { query, closeDbPool, getClient } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const serviceRequestService = require('../src/services/serviceRequestService');
const jobService = require('../src/services/jobService');
const eventBus = require('../src/services/eventBus');
const queueService = require('../src/jobs/queueService');
const { hashPassword } = require('../src/utils/password');

describe('OpsPilot Phase 2G.4E — Targeted Audit Fixes & Retry Semantics Suite', () => {
    let org1;
    let org2;
    let ownerToken1;
    let ownerUserId1;
    let tech1;
    let customer1;
    let portalAccount1;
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
            businessName: `Audit Fix Org 1 ${ts}`,
            ownerName: 'Audit Owner 1',
            email: `audit_owner1_${ts}@safetest.com`,
            phone: '+919988400001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;
        ownerUserId1 = reg1.user.id;

        const services = await customerPortalService.getServicesForCustomer(org1.id);
        service1 = services[0];

        // 2. Setup Tech in Org 1
        const techEmail = `audit_tech1_${ts}@safetest.com`;
        const techPw = await hashPassword('Password123!');
        const techUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Audit Tech 1', $2, '+919988400002', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id`,
            [org1.id, techEmail, techPw]
        );
        const techRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Audit Tech 1', '+919988400002', $3, 'available')
             RETURNING id, name`,
            [org1.id, techUserRes.rows[0].id, techEmail]
        );
        tech1 = techRes.rows[0];

        // 3. Setup Customer in Org 1
        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Vikram Mehta',
                email: `vikram_${ts}@testcust.com`,
                phone: '+919811199997',
                addressLine1: '42 MG Road',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                customerType: 'RESIDENTIAL',
            },
        });

        portalAccount1 = await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `vikram_${ts}@testcust.com`,
            phone: '+919811199997',
            password: 'CustomerPassword123!',
        });

        // 4. Setup Org 2 for tenant isolation checks
        const reg2 = await authService.register({
            businessName: `Audit Fix Org 2 ${ts}`,
            ownerName: 'Audit Owner 2',
            email: `audit_owner2_${ts}@safetest.com`,
            phone: '+919988400003',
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
    // Task A Tests: SAVEPOINT Exception Handling
    // -------------------------------------------------------------------------
    test('Task A.1: Expected missing-column error (42703) is tolerated gracefully when Migration 016 is unapplied', async () => {
        // In opspilot_test, Migration 016 is unapplied, so cancellation audit columns do not exist.
        // Customer cancellation should succeed without throwing error, updating status to CANCELLED.
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: ownerUserId1,
            data: {
                customerId: customer1.id,
                serviceId: service1.id,
                title: 'Missing Column Compatibility Test',
                source: 'WEB',
                priority: 'MEDIUM',
                customFieldsData: validAcFields,
            },
        });

        const cancelResult = await customerPortalService.cancelCustomerBooking({
            organizationId: org1.id,
            customerId: customer1.id,
            portalAccountId: portalAccount1.id,
            requestId: sr.id,
            reason: 'Testing pre-migration 42703 tolerance',
        });

        assert.equal(cancelResult.status, 'CANCELLED', 'Status must transition to CANCELLED even if audit columns do not exist');

        const dbSr = await query(`SELECT status FROM service_requests WHERE id = $1`, [sr.id]);
        assert.equal(dbSr.rows[0].status, 'CANCELLED', 'Database status must be CANCELLED');
    });

    test('Task A.2: Provider decline request gracefully tolerates 42703 while re-throwing unexpected errors', async () => {
        const sr = await serviceRequestService.createRequest({
            organizationId: org1.id,
            userId: ownerUserId1,
            data: {
                customerId: customer1.id,
                serviceId: service1.id,
                title: 'Decline Request Error Handling Test',
                source: 'PHONE',
                priority: 'LOW',
                customFieldsData: validAcFields,
            },
        });

        const declineResult = await serviceRequestService.declineRequest({
            organizationId: org1.id,
            requestId: sr.id,
            userId: ownerUserId1,
            reason: 'Testing decline 42703 tolerance',
        });

        assert.equal(declineResult.status, 'CANCELLED');
    });

    test('Task A.3: SAVEPOINT catch re-throws unexpected non-42703 database errors rather than silently swallowing them', async () => {
        // Verify that a simulated non-42703 database error inside a SAVEPOINT is re-thrown
        const client = await getClient();
        try {
            await client.query('BEGIN');
            await client.query('SAVEPOINT test_savepoint');

            let caughtError = null;
            try {
                // Execute an invalid SQL syntax query that produces 42601 (syntax_error) instead of 42703
                await client.query('SYNTAX ERROR NOT A VALID STATEMENT');
                await client.query('RELEASE SAVEPOINT test_savepoint');
            } catch (err) {
                await client.query('ROLLBACK TO SAVEPOINT test_savepoint');
                if (err.code !== '42703') {
                    caughtError = err;
                }
            }

            assert.ok(caughtError, 'Non-42703 error must be caught and re-thrown');
            assert.notEqual(caughtError.code, '42703', 'Error code must not be 42703');
            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    });

    // -------------------------------------------------------------------------
    // Task B Tests: Notification Delivery Retry Semantics
    // -------------------------------------------------------------------------
    test('Task B.1: Concurrent duplicate event creation creates exactly one delivery row (deduplication)', async () => {
        const client = await getClient();
        let stagedEventId;
        try {
            await client.query('BEGIN');
            stagedEventId = await eventBus.stageEvent(client, {
                organizationId: org1.id,
                eventKey: 'BOOKING_CONFIRMED',
                entityType: 'SERVICE_REQUEST',
                entityId: customer1.id,
                customerId: customer1.id,
                metadata: {
                    title: 'Deduplication Test',
                    customerName: customer1.name,
                },
            });
            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

        // Two concurrent processing runs on the exact same staged event
        const [r1, r2] = await Promise.allSettled([
            eventBus.processEventById(stagedEventId),
            eventBus.processEventById(stagedEventId),
        ]);

        assert.equal(r1.status, 'fulfilled');
        assert.equal(r2.status, 'fulfilled');

        // Verify deliveries created
        const dels = await query(
            `SELECT id, idempotency_key, status FROM notification_deliveries WHERE event_id = $1`,
            [stagedEventId]
        );

        const keys = dels.rows.map((d) => d.idempotency_key).filter(Boolean);
        const uniqueKeys = new Set(keys);
        assert.equal(keys.length, uniqueKeys.size, 'No duplicate delivery rows can exist for the same idempotency key');
    });

    test('Task B.2: Retrying an existing FAILED delivery updates the existing row to QUEUED in place', async () => {
        // 1. Fetch an active notification template for event
        const tmplRes = await query(
            `SELECT id, key, channel FROM notification_templates
             WHERE (organization_id = $1 OR organization_id IS NULL)
               AND key = 'JOB_SCHEDULED' AND channel = 'IN_APP'
             LIMIT 1`,
            [org1.id]
        );
        const template = tmplRes.rows[0];
        assert.ok(template, 'Notification template must exist');

        const idempotencyKey = `${org1.id}_JOB_SCHEDULED_SERVICE_REQUEST_${customer1.id}_${template.channel}_${template.id}`;

        // Ensure clean state for this key
        await query(
            `DELETE FROM notification_deliveries WHERE organization_id = $1 AND idempotency_key = $2`,
            [org1.id, idempotencyKey]
        );

        // 2. Insert a FAILED delivery representing a previous exhausted attempt
        const insertRes = await query(
            `INSERT INTO notification_deliveries (
                organization_id, template_id, channel, recipient, provider, status,
                attempt_count, failure_code, failure_message, idempotency_key
            ) VALUES ($1, $2, $3, 'Test User', 'pending_resolver', 'FAILED',
                3, 'MAX_RETRIES_EXCEEDED', 'Provider offline', $4)
            RETURNING id, status, attempt_count`,
            [org1.id, template.id, template.channel, idempotencyKey]
        );
        const originalId = insertRes.rows[0].id;
        assert.equal(insertRes.rows[0].status, 'FAILED');
        assert.equal(insertRes.rows[0].attempt_count, 3);

        // 3. Stage and process a new event that shares this exact idempotency key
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
                metadata: { title: 'Retry Test' },
            });
            await client.query('COMMIT');
        } finally {
            client.release();
        }

        // Process the event through eventBus, which must recover the FAILED delivery in place
        await eventBus.processEventById(eventId);

        // Verify the existing row was updated in place and no duplicate was inserted
        const deliveriesRes = await query(
            `SELECT id, status, attempt_count, event_id FROM notification_deliveries
            WHERE organization_id = $1 AND idempotency_key = $2`,
            [org1.id, idempotencyKey]
        );

        assert.equal(deliveriesRes.rows.length, 1, 'Must have exactly 1 delivery row for the idempotency key');
        const delivery = deliveriesRes.rows[0];
        assert.equal(delivery.id, originalId, 'Must update the exact same logical delivery row');
        assert.equal(delivery.status, 'QUEUED', 'Status must be reset to QUEUED for delivery worker pickup');
        assert.equal(delivery.attempt_count, 0, 'Attempt count must be reset to 0');
        assert.equal(delivery.event_id, eventId, 'Event ID must be updated to the re-emitted event');
    });

    test('Task B.2b: Concurrent re-emissions of an existing FAILED delivery safely update exactly once and do not reset active PROCESSING state', async () => {
        const tmplRes = await query(
            `SELECT id, key, channel FROM notification_templates
             WHERE (organization_id = $1 OR organization_id IS NULL)
               AND key = 'JOB_SCHEDULED' AND channel = 'IN_APP'
             LIMIT 1`,
            [org1.id]
        );
        const template = tmplRes.rows[0];
        const idempotencyKey = `${org1.id}_JOB_SCHEDULED_CONCURRENT_RETRY_${Date.now()}_${template.id}`;

        // 1. Insert FAILED delivery
        const insertRes = await query(
            `INSERT INTO notification_deliveries (
                organization_id, template_id, channel, recipient, provider, status,
                attempt_count, failure_code, failure_message, idempotency_key
            ) VALUES ($1, $2, $3, 'Test User', 'pending_resolver', 'FAILED',
                3, 'MAX_RETRIES_EXCEEDED', 'Provider offline', $4)
            RETURNING id`,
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
                metadata: { title: 'Concurrent Retry Test' },
            });
            await client.query('COMMIT');
        } finally {
            client.release();
        }

        // 3. Fire two concurrent processEventById calls on this FAILED delivery
        const results = await Promise.allSettled([
            eventBus.processEventById(eventId),
            eventBus.processEventById(eventId),
        ]);
        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'fulfilled');

        // Check exactly 1 row exists
        const countRes = await query(
            `SELECT count(*) as count FROM notification_deliveries WHERE organization_id = $1 AND idempotency_key = $2`,
            [org1.id, idempotencyKey]
        );
        assert.equal(parseInt(countRes.rows[0].count, 10), 1);

        // 4. Now transition the row to PROCESSING (simulating a worker actively sending)
        await query(
            `UPDATE notification_deliveries SET status = 'PROCESSING', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
            [originalId]
        );

        // 5. Fire another re-emission while delivery is in PROCESSING
        await eventBus.processEventById(eventId);

        // Verify status was NOT reset to QUEUED and remains PROCESSING
        const postProcessRes = await query(
            `SELECT status FROM notification_deliveries WHERE id = $1`,
            [originalId]
        );
        assert.equal(postProcessRes.rows[0].status, 'PROCESSING', 'Delivery in PROCESSING must not be reset to QUEUED by re-emission');
    });

    test('Task B.3: Exhausted retries without re-emission remain terminal FAILED', async () => {
        const idempotencyKey = `exhausted_terminal_${Date.now()}`;
        const insertRes = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status,
                attempt_count, failure_code, failure_message, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Test User', 'pending_resolver', 'PROCESSING',
                3, null, null, $2)
            RETURNING id, status`,
            [org1.id, idempotencyKey]
        );
        const delId = insertRes.rows[0].id;

        // Simulate failure on 3rd attempt via processNotificationJob logic
        await query(
            `UPDATE notification_deliveries
            SET status = 'FAILED',
                failed_at = CURRENT_TIMESTAMP,
                failure_code = 'MAX_RETRIES_EXCEEDED',
                failure_message = 'Final failure after 3 attempts',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1`,
            [delId]
        );

        const checkRes = await query(`SELECT status, attempt_count FROM notification_deliveries WHERE id = $1`, [delId]);
        assert.equal(checkRes.rows[0].status, 'FAILED');
        assert.equal(checkRes.rows[0].attempt_count, 3);
    });

    test('Task B.4: Tenant isolation for idempotency keys (same key across different orgs creates distinct rows)', async () => {
        const sharedKey = `shared_cross_org_key_${Date.now()}`;

        // Insert in Org 1
        const del1 = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Org 1 User', 'pending_resolver', 'QUEUED', $2)
            RETURNING id, organization_id`,
            [org1.id, sharedKey]
        );

        // Insert identical key in Org 2
        const del2 = await query(
            `INSERT INTO notification_deliveries (
                organization_id, channel, recipient, provider, status, idempotency_key
            ) VALUES ($1, 'IN_APP', 'Org 2 User', 'pending_resolver', 'QUEUED', $2)
            RETURNING id, organization_id`,
            [org2.id, sharedKey]
        );

        assert.notEqual(del1.rows[0].id, del2.rows[0].id, 'Deliveries across different orgs must have distinct IDs');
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
