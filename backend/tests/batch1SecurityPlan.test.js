const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const { io: ClientIo } = require('socket.io-client');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { initSocket, getIo } = require('../src/utils/socket');
const { generateAccessToken } = require('../src/utils/token');
const subscriptionBillingService = require('../src/services/subscriptionBillingService');
const env = require('../src/config/env');

let server;
let baseUrl;
let socketUrl;

async function apiRequest(pathName, options = {}) {
    const url = `${baseUrl}${pathName}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
        data = await response.json().catch(() => ({}));
    } else {
        data = await response.text().catch(() => '');
    }

    return {
        status: response.status,
        data,
        headers: response.headers,
    };
}

describe('Batch 1: Security Hardening (S10, S1, S1c, S2, S3)', () => {
    let ownerToken;
    let adminToken;
    let dispatcherToken;
    let customerToken;
    let orgId;
    let ownerId;
    let adminId;
    let dispatcherId;
    let customerId;

    const timestamp = Date.now();

    before(async () => {
        server = http.createServer(app);
        initSocket(server);

        await new Promise((resolve) => {
            server.listen(0, '127.0.0.1', () => {
                const address = server.address();
                baseUrl = `http://127.0.0.1:${address.port}`;
                socketUrl = `http://127.0.0.1:${address.port}`;
                resolve();
            });
        });

        const btRes = await query(`SELECT id FROM business_types LIMIT 1`);
        const businessTypeId = btRes.rows[0].id;

        const orgRes = await query(
            `INSERT INTO organizations (name, slug, business_type_id, status)
            VALUES ($1, $2, $3, 'ACTIVE')
            RETURNING id`,
            [`SecTest Org ${timestamp}`, `sec-test-org-${timestamp}`, businessTypeId]
        );
        orgId = orgRes.rows[0].id;

        const planRes = await query(`SELECT id FROM plans WHERE key = 'business' LIMIT 1`);
        const planId = planRes.rows[0].id;
        await query(
            `INSERT INTO subscriptions (organization_id, plan_id, status, provider, provider_subscription_id)
            VALUES ($1, $2, 'ACTIVE', 'RAZORPAY', $3)`,
            [orgId, planId, `sub_sec_batch1_${timestamp}`]
        );

        const ownerRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
            VALUES ($1, 'Owner Bob', $2, '9999999991', 'hash123', 'OWNER', 'ACTIVE')
            RETURNING id`,
            [orgId, `owner_${timestamp}@sec.local`]
        );
        ownerId = ownerRes.rows[0].id;
        ownerToken = generateAccessToken({ id: ownerId, organizationId: orgId, role: 'OWNER' });

        const adminRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
            VALUES ($1, 'Admin Alice', $2, '9999999992', 'hash123', 'ADMIN', 'ACTIVE')
            RETURNING id`,
            [orgId, `admin_${timestamp}@sec.local`]
        );
        adminId = adminRes.rows[0].id;
        adminToken = generateAccessToken({ id: adminId, organizationId: orgId, role: 'ADMIN' });

        const dispRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
            VALUES ($1, 'Disp Dan', $2, '9999999993', 'hash123', 'DISPATCHER', 'ACTIVE')
            RETURNING id`,
            [orgId, `disp_${timestamp}@sec.local`]
        );
        dispatcherId = dispRes.rows[0].id;
        dispatcherToken = generateAccessToken({ id: dispatcherId, organizationId: orgId, role: 'DISPATCHER' });

        const custRes = await query(
            `INSERT INTO customers (organization_id, name, email, phone)
            VALUES ($1, 'Customer Carl', $2, '9888888888')
            RETURNING id`,
            [orgId, `cust_${timestamp}@sec.local`]
        );
        customerId = custRes.rows[0].id;
        const cpaRes = await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
            VALUES ($1, $2, $3, 'hash123', 'ACTIVE')
            RETURNING id`,
            [orgId, customerId, `cust_${timestamp}@sec.local`]
        );
        customerToken = generateAccessToken({ id: cpaRes.rows[0].id, organizationId: orgId, customerId, role: 'CUSTOMER' });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeRedisClient();
        await closeDbPool();
    });

    describe('S10: Role Privilege Escalation Prevention', () => {
        test('OWNER cannot create PLATFORM_ADMIN via POST /api/v1/users (returns 403)', async () => {
            const res = await apiRequest('/api/v1/users', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerToken}` },
                body: {
                    fullName: 'Sneaky Platform Admin',
                    email: `bad_pa_${Date.now()}@sec.local`,
                    password: 'SecurePassword123!',
                    role: 'PLATFORM_ADMIN',
                },
            });
            assert.equal(res.status, 403);
            assert.match(res.data.message, /forbidden/i);
        });

        test('ADMIN cannot create PLATFORM_ADMIN, OWNER, or SUPERADMIN (returns 403)', async () => {
            for (const badRole of ['PLATFORM_ADMIN', 'OWNER', 'SUPERADMIN', 'CUSTOMER']) {
                const res = await apiRequest('/api/v1/users', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${adminToken}` },
                    body: {
                        fullName: `Sneaky ${badRole}`,
                        email: `bad_${badRole.toLowerCase()}_${Date.now()}@sec.local`,
                        password: 'SecurePassword123!',
                        role: badRole,
                    },
                });
                assert.equal(res.status, 403, `Role ${badRole} should be rejected with 403`);
            }
        });

        test('ADMIN cannot create another ADMIN (returns 403)', async () => {
            const res = await apiRequest('/api/v1/users', {
                method: 'POST',
                headers: { Authorization: `Bearer ${adminToken}` },
                body: {
                    fullName: 'Another Admin',
                    email: `admin2_${Date.now()}@sec.local`,
                    password: 'SecurePassword123!',
                    role: 'ADMIN',
                },
            });
            assert.equal(res.status, 403);
            assert.match(res.data.message, /not authorized/i);
        });

        test('OWNER can successfully create an ADMIN, DISPATCHER, TECHNICIAN, and ACCOUNTANT', async () => {
            for (const allowedRole of ['ADMIN', 'DISPATCHER', 'TECHNICIAN', 'ACCOUNTANT']) {
                const res = await apiRequest('/api/v1/users', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${ownerToken}` },
                    body: {
                        fullName: `Legit ${allowedRole}`,
                        email: `legit_${allowedRole.toLowerCase()}_${Date.now()}@sec.local`,
                        password: 'SecurePassword123!',
                        role: allowedRole,
                    },
                });
                assert.equal(res.status, 201, `Failed to create valid role ${allowedRole}`);
                assert.equal(res.data.data.role, allowedRole);
            }
        });

        test('DISPATCHER is forbidden from creating any users (returns 403)', async () => {
            const res = await apiRequest('/api/v1/users', {
                method: 'POST',
                headers: { Authorization: `Bearer ${dispatcherToken}` },
                body: {
                    fullName: 'Unauthorized Tech',
                    email: `unauth_${Date.now()}@sec.local`,
                    password: 'SecurePassword123!',
                    role: 'TECHNICIAN',
                },
            });
            assert.equal(res.status, 403);
        });

        test('Rejects invalid email format and weak passwords (< 8 chars)', async () => {
            const badEmailRes = await apiRequest('/api/v1/users', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerToken}` },
                body: {
                    fullName: 'Bad Email User',
                    email: 'not-an-email',
                    password: 'SecurePassword123!',
                    role: 'DISPATCHER',
                },
            });
            assert.equal(badEmailRes.status, 400);

            const shortPassRes = await apiRequest('/api/v1/users', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerToken}` },
                body: {
                    fullName: 'Short Pass User',
                    email: `shortpass_${Date.now()}@sec.local`,
                    password: '123',
                    role: 'DISPATCHER',
                },
            });
            assert.equal(shortPassRes.status, 400);
        });

        test('Direct SQL INSERT of invalid role string fails database CHECK constraint', async () => {
            await assert.rejects(
                async () => {
                    await query(
                        `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
                        VALUES ($1, 'Hacker Role', $2, '9999999994', 'hash123', 'UNAUTHORIZED_SUPER_ROLE', 'ACTIVE')`,
                        [orgId, `hacker_${Date.now()}@sec.local`]
                    );
                },
                (err) => {
                    return err.message.includes('users_role_check');
                }
            );
        });
    });

    describe('S1 & S1c: Razorpay Subscription Webhook Security', () => {
        test('Rejects webhook without signature (400)', async () => {
            const res = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
                method: 'POST',
                body: { event: 'subscription.charged' },
            });
            assert.equal(res.status, 400);
            assert.match(res.data.message, /invalid webhook signature/i);
        });

        test('Rejects webhook with forged signature (400)', async () => {
            const res = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
                method: 'POST',
                headers: { 'x-razorpay-signature': '0000000000000000000000000000000000000000000000000000000000000000' },
                body: { event: 'subscription.charged' },
            });
            assert.equal(res.status, 400);
            assert.match(res.data.message, /invalid webhook signature/i);
        });

        test('Valid signature with unmatched provider_subscription_id does NOT mutate body organizationId', async () => {
            const payload = {
                event: 'subscription.activated',
                organizationId: orgId,
                payload: {
                    subscription: { entity: { id: `sub_non_existent_${Date.now()}` } },
                },
            };
            const rawBody = JSON.stringify(payload);
            const signature = subscriptionBillingService.generateWebhookSignature(rawBody);

            const res = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': signature,
                },
                body: payload,
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.unmatched, true);
        });

        test('Processes valid subscription webhook atomically and deduplicates subsequent events', async () => {
            const providerSubId = `sub_sec_batch1_${timestamp}`;
            const eventId = `evt_test_dedupe_${Date.now()}`;
            const payload = {
                event: 'subscription.charged',
                payload: {
                    subscription: { entity: { id: providerSubId } },
                    payment: { entity: { id: `pay_test_${Date.now()}`, amount: 50000 } },
                },
            };
            const rawBody = JSON.stringify(payload);
            const signature = subscriptionBillingService.generateWebhookSignature(rawBody);

            const res1 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': signature,
                    'x-razorpay-event-id': eventId,
                },
                body: payload,
            });
            assert.equal(res1.status, 200);
            assert.equal(res1.data.processed, true);

            const res2 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': signature,
                    'x-razorpay-event-id': eventId,
                },
                body: payload,
            });
            assert.equal(res2.status, 200);
            assert.equal(res2.data.duplicate, true);
        });

        test('Simulation endpoint refuses to run in production mode (403)', async () => {
            const originalEnv = process.env.NODE_ENV;
            try {
                process.env.NODE_ENV = 'production';
                const res = await apiRequest('/api/v1/subscriptions/demo/simulate-payment', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${ownerToken}` },
                    body: { type: 'success' },
                });
                assert.equal(res.status, 403);
            } finally {
                process.env.NODE_ENV = originalEnv;
            }
        });
    });

    describe('S2 & S3: Socket Rooms and Authentication Hardening', () => {
        test('CUSTOMER token cannot join org room via join_org', async () => {
            const socket = ClientIo(socketUrl, {
                auth: { token: customerToken },
                transports: ['websocket'],
                reconnection: false,
            });

            await new Promise((res) => socket.on('connect', res));

            let ackResult = null;
            await new Promise((res) => {
                socket.emit('join_org', { organizationId: orgId }, (ack) => {
                    ackResult = ack;
                    res();
                });
            });

            assert.ok(ackResult !== null);
            assert.equal(ackResult.success, false);
            assert.match(ackResult.error, /forbidden/i);

            socket.disconnect();
        });

        test('STAFF member (Owner) is allowed in org staff room', async () => {
            const socket = ClientIo(socketUrl, {
                auth: { token: ownerToken },
                transports: ['websocket'],
                reconnection: false,
            });

            await new Promise((res) => socket.on('connect', res));

            let ackResult = null;
            await new Promise((res) => {
                socket.emit('join_org', { organizationId: orgId }, (ack) => {
                    ackResult = ack;
                    res();
                });
            });

            assert.ok(ackResult !== null);
            assert.equal(ackResult.success, true);

            socket.disconnect();
        });

        test('join_job_tracking rejects invalid / non-UUID jobId', async () => {
            const socket = ClientIo(socketUrl, {
                auth: { token: ownerToken },
                transports: ['websocket'],
                reconnection: false,
            });

            await new Promise((res) => socket.on('connect', res));

            let ackResult = null;
            await new Promise((res) => {
                socket.emit('join_job_tracking', { jobId: 'invalid-not-a-uuid' }, (ack) => {
                    ackResult = ack;
                    res();
                });
            });

            assert.equal(ackResult.success, false);
            assert.match(ackResult.error, /valid job uuid/i);

            socket.disconnect();
        });

        test('Deactivated user is rejected during socket authentication handshake', async () => {
            const deactRes = await query(
                `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
                VALUES ($1, 'Deactivated Dan', $2, '9999999995', 'hash123', 'DISPATCHER', 'INACTIVE')
                RETURNING id`,
                [orgId, `deact_${Date.now()}@sec.local`]
            );
            const deactToken = generateAccessToken({ id: deactRes.rows[0].id, organizationId: orgId, role: 'DISPATCHER' });

            const socket = ClientIo(socketUrl, {
                auth: { token: deactToken },
                transports: ['websocket'],
                reconnection: false,
            });

            let errorReceived = null;
            await new Promise((res) => {
                socket.on('connect_error', (err) => {
                    errorReceived = err;
                    res();
                });
                socket.on('connect', () => {
                    res();
                });
            });

            assert.ok(errorReceived !== null, 'Socket connection should have failed with connect_error');
            assert.match(errorReceived.message, /deactivated|Authentication failed/i);
            socket.disconnect();
        });
    });
});