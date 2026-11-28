const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { spawnSync } = require('child_process');
const path = require('path');
const { io: ClientIo } = require('socket.io-client');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const { initSocket, getIo } = require('../src/utils/socket');
const razorpayService = require('../src/services/razorpayService');
const paymentService = require('../src/services/paymentService');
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

describe('OpsPilot Automated Security Rules Tests', () => {
    let tokenOrgA;
    let tokenOrgB;
    let orgAId;
    let orgBId;
    let invoiceAId;
    let paymentAId;
    let gatewayOrderIdA;

    const timestamp = Date.now();
    const emailOrgA = `sec_org_a_${timestamp}@security-test.local`;
    const emailOrgB = `sec_org_b_${timestamp}@security-test.local`;

    before(async () => {
        server = http.createServer(app);
        initSocket(server);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                socketUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        // Clean any residual test data
        await query('DELETE FROM users WHERE email IN ($1, $2)', [emailOrgA, emailOrgB]);
        await query("DELETE FROM organizations WHERE slug LIKE 'sec-org-%'");

        // Register Org A
        const resA = await apiRequest('/api/v1/auth/register', {
            method: 'POST',
            body: {
                ownerName: 'Security Admin A',
                businessName: `Sec Org A ${timestamp}`,
                email: emailOrgA,
                phone: '+91 98111 22331',
                businessType: 'ac_hvac',
                password: 'Password123!',
                confirmPassword: 'Password123!',
            },
        });
        assert.strictEqual(resA.status, 201);
        tokenOrgA = resA.data.data.accessToken;
        orgAId = resA.data.data.organization.id;

        // Register Org B
        const resB = await apiRequest('/api/v1/auth/register', {
            method: 'POST',
            body: {
                ownerName: 'Security Admin B',
                businessName: `Sec Org B ${timestamp}`,
                email: emailOrgB,
                phone: '+91 98222 33442',
                businessType: 'solar',
                password: 'Password123!',
                confirmPassword: 'Password123!',
            },
        });
        assert.strictEqual(resB.status, 201);
        tokenOrgB = resB.data.data.accessToken;
        orgBId = resB.data.data.organization.id;

        // Create a customer, job, and invoice for Org A to test webhook security
        const custRes = await query(
            `INSERT INTO customers (organization_id, name, phone, email)
             VALUES ($1, 'Cust A', '+919900011223', $2) RETURNING id`,
            [orgAId, `cust_${timestamp}@test.local`]
        );
        const customerId = custRes.rows[0].id;

        const jobRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, job_number, title, status)
             VALUES ($1, $2, $3, 'Security Test Job', 'COMPLETED') RETURNING id`,
            [orgAId, customerId, `JOB-SEC-${timestamp}`]
        );
        const jobId = jobRes.rows[0].id;

        const invRes = await query(
            `INSERT INTO invoices (
                organization_id, customer_id, job_id, invoice_number, subtotal, tax_amount,
                total_amount, balance_due, status, currency
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'FINALIZED', 'INR') RETURNING id`,
            [orgAId, customerId, jobId, `INV-SEC-${timestamp}`, 1000.00, 180.00, 1180.00, 1180.00]
        );
        invoiceAId = invRes.rows[0].id;

        // Configure active verified payment gateway for Org A (required in Phase 2C direct payments)
        const { encryptCredential } = require('../src/utils/gatewayEncryption');
        await query(
            `INSERT INTO organization_payment_gateways (
                organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status, verified_at
            ) VALUES ($1, 'RAZORPAY', $2, $3, $4, true, 'VERIFIED', NOW())
            ON CONFLICT (organization_id, provider) DO UPDATE SET is_active = true, verification_status = 'VERIFIED', verified_at = NOW()`,
            [orgAId, 'rzp_test_sec_key', encryptCredential('sec_secret_key'), encryptCredential(env.RAZORPAY.WEBHOOK_SECRET)]
        );

        // Initiate Razorpay order for this invoice
        const orderRes = await paymentService.initiateRazorpayOrder({
            organizationId: orgAId,
            invoiceId: invoiceAId,
        });
        gatewayOrderIdA = orderRes.internalOrderId;
        paymentAId = orderRes.paymentId;
    });

    after(async () => {
        // Clean up test data
        await query('DELETE FROM organization_payment_gateways WHERE organization_id IN ($1, $2)', [orgAId, orgBId]);
        await query('DELETE FROM payments WHERE organization_id IN ($1, $2)', [orgAId, orgBId]);
        await query('DELETE FROM invoices WHERE organization_id IN ($1, $2)', [orgAId, orgBId]);
        await query('DELETE FROM jobs WHERE organization_id IN ($1, $2)', [orgAId, orgBId]);
        await query('DELETE FROM customers WHERE organization_id IN ($1, $2)', [orgAId, orgBId]);
        await query('DELETE FROM users WHERE email IN ($1, $2)', [emailOrgA, emailOrgB]);
        await query('DELETE FROM organizations WHERE id IN ($1, $2)', [orgAId, orgBId]);

        // Clean up rate-limit test keys in Redis
        const redis = getRedisClient();
        if (redis) {
            const keys = await redis.keys('rl:login:203.0.113.*');
            if (keys.length > 0) {
                await redis.del(...keys);
            }
            const keys2 = await redis.keys('rl:login:198.51.100.*');
            if (keys2.length > 0) {
                await redis.del(...keys2);
            }
        }

        await new Promise((resolve) => server.close(resolve));
        await closeDbPool();
        await closeRedisClient();
    });

    // -------------------------------------------------------------------------
    // Rule 1: Socket.IO Authentication & Multi-Tenant Event Isolation
    // -------------------------------------------------------------------------
    describe('1. Socket.IO Security Rules', () => {
        test('Client with no token receives connect error', async () => {
            const client = ClientIo(socketUrl, {
                transports: ['websocket'],
                reconnection: false,
                timeout: 3000,
            });

            const error = await new Promise((resolve) => {
                client.on('connect_error', (err) => resolve(err));
                client.on('connect', () => resolve(new Error('Unexpectedly connected without token')));
            });

            assert.ok(error instanceof Error, 'Expected connect_error');
            assert.match(error.message, /authentication required/i);
            client.disconnect();
        });

        test('Client with garbage token receives connect error', async () => {
            const client = ClientIo(socketUrl, {
                auth: { token: 'invalid_garbage_token_string' },
                transports: ['websocket'],
                reconnection: false,
                timeout: 3000,
            });

            const error = await new Promise((resolve) => {
                client.on('connect_error', (err) => resolve(err));
                client.on('connect', () => resolve(new Error('Unexpectedly connected with garbage token')));
            });

            assert.ok(error instanceof Error, 'Expected connect_error');
            assert.match(error.message, /invalid token/i);
            client.disconnect();
        });

        test("User from Org B emitting join_org(A) must NOT receive A's job.status.updated; user from A must receive them", async () => {
            const socketA = ClientIo(socketUrl, {
                auth: { token: tokenOrgA },
                transports: ['websocket'],
                reconnection: false,
            });
            const socketB = ClientIo(socketUrl, {
                auth: { token: tokenOrgB },
                transports: ['websocket'],
                reconnection: false,
            });

            await Promise.all([
                new Promise((res) => socketA.on('connect', res)),
                new Promise((res) => socketB.on('connect', res)),
            ]);

            // Both sockets emit join_org with Organization A's id
            socketA.emit('join_org', { organizationId: orgAId });
            socketB.emit('join_org', { organizationId: orgAId });

            // Allow room membership to propagate
            await new Promise((res) => setTimeout(res, 50));

            let socketAReceived = null;
            let socketBReceived = null;

            socketA.on('job.status.updated', (event) => {
                socketAReceived = event;
            });
            socketB.on('job.status.updated', (event) => {
                socketBReceived = event;
            });

            // Emit job.status.updated event targeting Org A
            const io = getIo();
            const testPayload = { jobId: 'job-sec-test-123', status: 'IN_PROGRESS' };
            io.to(`org:${orgAId}`).emit('job.status.updated', testPayload);

            // Wait for potential delivery
            await new Promise((res) => setTimeout(res, 300));

            // Socket A (belongs to Org A) MUST receive the event
            assert.ok(socketAReceived !== null, 'Socket A should have received job.status.updated');
            assert.strictEqual(socketAReceived.jobId, 'job-sec-test-123');

            // Socket B (belongs to Org B) must NOT receive the event
            assert.strictEqual(socketBReceived, null, 'Socket B must NOT receive job.status.updated for Org A');

            socketA.disconnect();
            socketB.disconnect();
        });
    });

    // -------------------------------------------------------------------------
    // Rule 2: razorpayService.verifyPaymentSignature
    // -------------------------------------------------------------------------
    describe('2. razorpayService.verifyPaymentSignature Rules', () => {
        test('Returns false when signature is missing', () => {
            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    orderId: 'order_ABC1234567',
                    paymentId: 'pay_XYZ1234567',
                    signature: '',
                }),
                false
            );
            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    orderId: 'order_ABC1234567',
                    paymentId: 'pay_XYZ1234567',
                }),
                false
            );
        });

        test('Returns false when orderId is missing', () => {
            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    orderId: '',
                    paymentId: 'pay_XYZ1234567',
                    signature: 'dummy_signature_hex',
                }),
                false
            );
            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    paymentId: 'pay_XYZ1234567',
                    signature: 'dummy_signature_hex',
                }),
                false
            );
        });

        test('Returns false when orderId starts with "order_direct_"', () => {
            const directOrderId = `order_direct_${Date.now()}`;
            const validMockSig = razorpayService.generatePaymentSignature(directOrderId, 'pay_mock_123456');

            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    orderId: directOrderId,
                    paymentId: 'pay_mock_123456',
                    signature: validMockSig,
                }),
                false
            );
            assert.strictEqual(
                razorpayService.verifyPaymentSignature({
                    orderId: directOrderId,
                    paymentId: 'pay_mock_123456',
                }),
                false
            );
        });
    });

    // -------------------------------------------------------------------------
    // Rule 3: paymentService Webhook Security & Amount Verification
    // -------------------------------------------------------------------------
    describe('3. paymentService Webhook Rules', () => {
        test('Event that is not payment.captured or order.paid must be ignored and not change invoice or payment', async () => {
            const rawBody = JSON.stringify({
                entity: 'event',
                event: 'payment.failed',
                payload: {
                    payment: {
                        entity: {
                            id: `pay_failed_${Date.now()}`,
                            order_id: gatewayOrderIdA,
                            amount: 118000,
                        },
                    },
                },
            });
            const signature = razorpayService.generateWebhookSignature(rawBody);

            const result = await paymentService.handleWebhook({
                rawBody,
                signature,
                event: 'payment.failed',
                payload: JSON.parse(rawBody).payload,
            });

            assert.strictEqual(result.ignored, true);

            // Verify invoice and payment are NOT changed
            const invCheck = await query('SELECT status, balance_due FROM invoices WHERE id = $1', [invoiceAId]);
            assert.strictEqual(invCheck.rows[0].status, 'FINALIZED');
            assert.strictEqual(parseFloat(invCheck.rows[0].balance_due), 1180.00);

            const payCheck = await query('SELECT status FROM payments WHERE id = $1', [paymentAId]);
            assert.strictEqual(payCheck.rows[0].status, 'CREATED');
        });

        test('Captured event whose amount differs from order amount must be ignored and not change invoice or payment', async () => {
            const wrongAmountPaise = 50000; // Invoice order amount is 118000 paise (1180.00 INR)
            const rawBody = JSON.stringify({
                entity: 'event',
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: `pay_mismatch_${Date.now()}`,
                            order_id: gatewayOrderIdA,
                            amount: wrongAmountPaise,
                        },
                    },
                },
            });
            const signature = razorpayService.generateWebhookSignature(rawBody);

            const result = await paymentService.handleWebhook({
                rawBody,
                signature,
                event: 'payment.captured',
                payload: JSON.parse(rawBody).payload,
            });

            assert.strictEqual(result.ignored, true);

            // Verify invoice and payment are still untouched
            const invCheck = await query('SELECT status, balance_due FROM invoices WHERE id = $1', [invoiceAId]);
            assert.strictEqual(invCheck.rows[0].status, 'FINALIZED');
            assert.strictEqual(parseFloat(invCheck.rows[0].balance_due), 1180.00);

            const payCheck = await query('SELECT status FROM payments WHERE id = $1', [paymentAId]);
            assert.strictEqual(payCheck.rows[0].status, 'CREATED');
        });
    });

    // -------------------------------------------------------------------------
    // Rule 4: razorpayService.createOrder Error Handling & Order ID Guard
    // -------------------------------------------------------------------------
    describe('4. razorpayService.createOrder Rules', () => {
        test('Must throw status 502 when Razorpay API call fails', async () => {
            const originalFetch = global.fetch;
            try {
                // Mock fetch to simulate Razorpay API failure
                global.fetch = async () => {
                    return {
                        ok: false,
                        status: 500,
                        text: async () => 'Internal Server Error from Razorpay Gateway',
                    };
                };

                // Temporarily disable mockMode to execute the HTTP call path
                const originalKeyId = razorpayService.keyId;
                const originalKeySecret = razorpayService.keySecret;
                razorpayService.keyId = 'rzp_live_production_key_123';
                razorpayService.keySecret = 'live_production_secret_456';

                razorpayService.forceLiveApi = true;

                let thrownError = null;
                try {
                    await razorpayService.createOrder({
                        amountPaise: 50000,
                        currency: 'INR',
                        receipt: 'RCPT-TEST',
                    });
                } catch (err) {
                    thrownError = err;
                } finally {
                    razorpayService.forceLiveApi = false;
                    razorpayService.keyId = originalKeyId;
                    razorpayService.keySecret = originalKeySecret;
                }

                assert.ok(thrownError, 'Expected createOrder to throw an error');
                assert.strictEqual(thrownError.statusCode, 502);
            } finally {
                global.fetch = originalFetch;
            }
        });

        test('Must never return an order id that starts with "order_direct_"', async () => {
            const order = await razorpayService.createOrder({
                amountPaise: 25000,
                currency: 'INR',
                receipt: 'RCPT-VALID',
            });

            assert.ok(order.id, 'Expected an order ID to be returned');
            assert.strictEqual(
                order.id.startsWith('order_direct_'),
                false,
                `Order ID should not start with order_direct_: ${order.id}`
            );
        });
    });

    // -------------------------------------------------------------------------
    // Rule 5: config/env.js Production Validation in Child Process
    // -------------------------------------------------------------------------
    describe('5. config/env.js Production Enforcement Rules', () => {
        const envScript = 'require("./src/config/env")';
        const projectRoot = path.resolve(__dirname, '..');

        const baseValidProductionEnv = {
            PATH: process.env.PATH,
            NODE_ENV: 'production',
            JWT_ACCESS_SECRET: 'production_strong_secret_key_1234567890_valid',
            JWT_REFRESH_SECRET: 'production_strong_secret_key_0987654321_valid',
            DATABASE_URL: 'postgresql://postgres:password@localhost:5432/opspilot_prod',
            REDIS_URL: 'redis://localhost:6379',
            CLIENT_URL: 'https://app.opspilot.com',
            RAZORPAY_KEY_ID: 'rzp_live_real_key_123456',
            RAZORPAY_KEY_SECRET: 'real_secret_live_654321',
            GATEWAY_ENCRYPTION_KEY: 'b3BzcGlsb3RfZGV2X2dhdGV3YXlfa2V5XzMyYnl0ZSE=',
            RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET: 'production_valid_webhook_secret_32chars_long!',
        };

        function runChildWithEnv(customEnv) {
            return spawnSync('node', ['-e', envScript], {
                cwd: projectRoot,
                env: customEnv,
                encoding: 'utf8',
            });
        }

        test('With NODE_ENV=production and missing DATABASE_URL, requiring env.js must throw', () => {
            const testEnv = { ...baseValidProductionEnv, DATABASE_URL: '' };
            const proc = runChildWithEnv(testEnv);
            assert.notStrictEqual(proc.status, 0, 'Child process should fail');
            assert.match(proc.stderr, /DATABASE_URL/i);
        });

        test('With NODE_ENV=production and missing REDIS_URL, requiring env.js must throw', () => {
            const testEnv = { ...baseValidProductionEnv, REDIS_URL: '' };
            const proc = runChildWithEnv(testEnv);
            assert.notStrictEqual(proc.status, 0, 'Child process should fail');
            assert.match(proc.stderr, /REDIS_URL/i);
        });

        test('With NODE_ENV=production and missing CLIENT_URL, requiring env.js must throw', () => {
            const testEnv = { ...baseValidProductionEnv, CLIENT_URL: '', FRONTEND_URL: '' };
            const proc = runChildWithEnv(testEnv);
            assert.notStrictEqual(proc.status, 0, 'Child process should fail');
            assert.match(proc.stderr, /CLIENT_URL/i);
        });

        test('With NODE_ENV=production and missing Razorpay keys, requiring env.js must throw', () => {
            const testEnv1 = { ...baseValidProductionEnv, RAZORPAY_KEY_ID: '' };
            const proc1 = runChildWithEnv(testEnv1);
            assert.notStrictEqual(proc1.status, 0, 'Child process should fail on missing RAZORPAY_KEY_ID');
            assert.match(proc1.stderr, /RAZORPAY_KEY_ID/i);

            const testEnv2 = { ...baseValidProductionEnv, RAZORPAY_KEY_SECRET: '' };
            const proc2 = runChildWithEnv(testEnv2);
            assert.notStrictEqual(proc2.status, 0, 'Child process should fail on missing RAZORPAY_KEY_SECRET');
            assert.match(proc2.stderr, /RAZORPAY_KEY_SECRET/i);
        });

        test('With NODE_ENV=production and all required variables provided, requiring env.js succeeds', () => {
            const proc = runChildWithEnv(baseValidProductionEnv);
            assert.strictEqual(proc.status, 0, `Child process unexpectedly failed with: ${proc.stderr}`);
        });
    });

    // -------------------------------------------------------------------------
    // Rule 6: Login Rate Limiter & Trust Proxy IP Isolation
    // -------------------------------------------------------------------------
    describe('6. Login Rate Limit with Trust Proxy Rules', () => {
        test('Requests with different X-Forwarded-For IPs do not share one rate-limit bucket', async () => {
            const ip1 = '203.0.113.195';
            const ip2 = '198.51.100.42';

            // Clear any prior rate-limit entries for these IPs
            const redis = getRedisClient();
            if (redis) {
                await redis.del(`rl:login:${ip1}`);
                await redis.del(`rl:login:${ip2}`);
            }

            // Exhaust rate limit for ip1 (AUTH_RATE_LIMIT_MAX = 10)
            for (let i = 0; i < 10; i++) {
                const res = await apiRequest('/api/v1/auth/login', {
                    method: 'POST',
                    headers: {
                        'x-forwarded-for': ip1,
                        'x-test-rate-limit': 'true',
                    },
                    body: { email: `nonexistent_${i}@test.com`, password: 'WrongPassword123!' },
                });
                assert.notStrictEqual(res.status, 429, `Attempt ${i + 1} for ip1 should not be rate-limited yet`);
            }

            // 11th request from ip1 MUST be rate-limited (status 429)
            const blockedRes = await apiRequest('/api/v1/auth/login', {
                method: 'POST',
                headers: {
                    'x-forwarded-for': ip1,
                    'x-test-rate-limit': 'true',
                },
                body: { email: 'another@test.com', password: 'WrongPassword123!' },
            });
            assert.strictEqual(blockedRes.status, 429, 'ip1 must receive 429 Too Many Requests');
            const responseBody = typeof blockedRes.data === 'string' ? blockedRes.data : JSON.stringify(blockedRes.data);
            assert.match(responseBody, /too many/i);

            // Request from ip2 with different X-Forwarded-For must NOT be blocked (has its own bucket)
            const ip2Res = await apiRequest('/api/v1/auth/login', {
                method: 'POST',
                headers: {
                    'x-forwarded-for': ip2,
                    'x-test-rate-limit': 'true',
                },
                body: { email: 'user_ip2@test.com', password: 'WrongPassword123!' },
            });
            assert.notStrictEqual(
                ip2Res.status,
                429,
                `ip2 request should NOT be blocked by ip1 rate limit bucket (got ${ip2Res.status})`
            );
        });
    });
});
