const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const invoiceService = require('../src/services/invoiceService');
const organizationGatewayService = require('../src/services/organizationGatewayService');
const paymentService = require('../src/services/paymentService');
const razorpayService = require('../src/services/razorpayService');
const { encryptCredential, decryptCredential, getGatewayEncryptionKey } = require('../src/utils/gatewayEncryption');
const { generateAccessToken } = require('../src/utils/token');
const customerPortalService = require('../src/services/customerPortalService');
const { hashPassword } = require('../src/utils/password');
const eventBus = require('../src/services/eventBus');
const queueService = require('../src/jobs/queueService');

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
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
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

describe('PHASE 2C — DIRECT PROVIDER PAYMENTS & GATEWAY CREDENTIAL ENCRYPTION', () => {
    let orgA;
    let ownerAToken;
    let techAToken;
    let orgB;
    let ownerBToken;
    let customerA;
    let customerAToken;
    let customerB;
    let customerBToken;

    const ts = Date.now();
    const orgAKeyId = `rzp_test_orgA_${ts}`;
    const orgAKeySecret = `secret_orgA_secure_${ts}`;
    const orgAWebhookSecret = `whsec_orgA_${ts}`;

    const orgBKeyId = `rzp_test_orgB_${ts}`;
    const orgBKeySecret = `secret_orgB_secure_${ts}`;
    const orgBWebhookSecret = `whsec_orgB_${ts}`;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        // 1. Create Org A and Owner A
        const regA = await authService.register({
            businessName: `Org A HVAC ${ts}`,
            ownerName: 'Owner A',
            email: `ownerA_${ts}@p2ctest.com`,
            phone: '+91 98200 90001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        orgA = regA.organization;
        ownerAToken = regA.accessToken;

        const techRes = await query(
            `INSERT INTO users (organization_id, email, phone, password_hash, full_name, role, status)
             VALUES ($1, $2, '+91 98200 90099', $3, 'Tech A', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
            [orgA.id, `tech_${ts}@p2ctest.com`, 'hash']
        );
        techAToken = generateAccessToken({
            id: techRes.rows[0].id,
            organizationId: orgA.id,
            role: 'TECHNICIAN',
        });

        // 2. Create Org B and Owner B
        const regB = await authService.register({
            businessName: `Org B Solar ${ts}`,
            ownerName: 'Owner B',
            email: `ownerB_${ts}@p2ctest.com`,
            phone: '+91 98200 90002',
            password: 'Password123!',
            businessType: 'solar',
        });
        orgB = regB.organization;
        ownerBToken = regB.accessToken;

        // 3. Create Customers
        customerA = await customerService.createCustomer({
            organizationId: orgA.id,
            data: {
                name: 'Customer A OrgA',
                email: `custA_${ts}@p2ctest.com`,
                phone: '+91 98200 90010',
                addressLine1: 'Address A',
                city: 'Mumbai',
            },
        });
        const custPw = await hashPassword('CustomerPass123!');
        await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')`,
            [orgA.id, customerA.id, `custA_${ts}@p2ctest.com`, custPw]
        );
        const loginA = await customerPortalService.login({
            email: `custA_${ts}@p2ctest.com`,
            password: 'CustomerPass123!',
            organizationId: orgA.id,
        });
        customerAToken = loginA.accessToken;

        customerB = await customerService.createCustomer({
            organizationId: orgB.id,
            data: {
                name: 'Customer B OrgB',
                email: `custB_${ts}@p2ctest.com`,
                phone: '+91 98200 90020',
                addressLine1: 'Address B',
                city: 'Pune',
            },
        });
        await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')`,
            [orgB.id, customerB.id, `custB_${ts}@p2ctest.com`, custPw]
        );
        const loginB = await customerPortalService.login({
            email: `custB_${ts}@p2ctest.com`,
            password: 'CustomerPass123!',
            organizationId: orgB.id,
        });
        customerBToken = loginB.accessToken;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await eventBus.drain();
        await queueService.drain();
        await closeDbPool();
        await closeRedisClient();
    });

    // =========================================================================
    // 1. ENCRYPTION ARCHITECTURE
    // =========================================================================
    describe('1. Gateway Credential Encryption Architecture', () => {
        test('Round-trip encryption and decryption preserves raw secret', () => {
            const rawSecret = 'rzp_live_super_secret_key_12345';
            const encrypted = encryptCredential(rawSecret);

            assert.ok(encrypted.startsWith('v1:'), 'Ciphertext must start with format prefix v1:');
            const parts = encrypted.split(':');
            assert.equal(parts.length, 4, 'Encrypted format must have 4 segments: v1:iv:tag:ciphertext');

            const decrypted = decryptCredential(encrypted);
            assert.equal(decrypted, rawSecret, 'Decrypted value must match original plaintext');
        });

        test('Encryption generates a unique cryptographically secure IV for every invocation', () => {
            const rawSecret = 'repeated_secret_value';
            const enc1 = encryptCredential(rawSecret);
            const enc2 = encryptCredential(rawSecret);

            assert.notEqual(enc1, enc2, 'Two encryptions of the same plaintext must yield different ciphertexts');

            const iv1 = enc1.split(':')[1];
            const iv2 = enc2.split(':')[1];
            assert.notEqual(iv1, iv2, 'IVs must be unique per operation');
        });

        test('Rejects tampered ciphertext with authenticated decryption failure', () => {
            const rawSecret = 'secret_to_tamper';
            const encrypted = encryptCredential(rawSecret);
            const parts = encrypted.split(':');

            // Alter last character of ciphertext
            const tamperedCiphertext = parts[3].slice(0, -2) + 'aa';
            const tamperedPayload = `${parts[0]}:${parts[1]}:${parts[2]}:${tamperedCiphertext}`;

            assert.throws(() => {
                decryptCredential(tamperedPayload);
            }, /Authentication tag verification failed|Unsupported state/i);
        });

        test('Rejects tampered authentication tag', () => {
            const rawSecret = 'secret_to_tamper_tag';
            const encrypted = encryptCredential(rawSecret);
            const parts = encrypted.split(':');

            // Alter auth tag with a valid 16-byte base64 value
            const tamperedTag = Buffer.from('00'.repeat(16), 'hex').toString('base64');
            const tamperedPayload = `${parts[0]}:${parts[1]}:${tamperedTag}:${parts[3]}`;

            assert.throws(() => {
                decryptCredential(tamperedPayload);
            }, /Authentication tag verification failed/i);
        });

        test('Rejects malformed ciphertext payload format', () => {
            assert.throws(() => {
                decryptCredential('invalid_format_string');
            }, /Invalid encrypted credential format/i);

            assert.throws(() => {
                decryptCredential('v2:abc:def:ghi');
            }, /Invalid encrypted credential format/i);
        });

        test('Fails safely on missing or invalid encryption key', () => {
            assert.throws(() => {
                encryptCredential('some_secret', 'dGVzdA=='); // 4 bytes decoded
            }, /32 bytes/i);

            assert.throws(() => {
                encryptCredential('some_secret', '');
            }, /GATEWAY_ENCRYPTION_KEY is required/i);
        });
    });

    // =========================================================================
    // 2. TENANT ISOLATION AND GATEWAY CONFIGURATION
    // =========================================================================
    describe('2. Organization Gateway Configuration & Role Authorization', () => {
        test('Unauthorized role (TECHNICIAN) cannot read or configure gateway', async () => {
            const getRes = await apiRequest('/api/v1/payments/gateway', {
                headers: { Authorization: `Bearer ${techAToken}` },
            });
            assert.equal(getRes.status, 403, 'Technician must receive 403 on GET /gateway');

            const postRes = await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${techAToken}` },
                body: { keyId: 'rzp_tech_hack', keySecret: 'secret_tech_hack' },
            });
            assert.equal(postRes.status, 403, 'Technician must receive 403 on POST /gateway');
        });

        test('Customer role cannot access organization gateway endpoints', async () => {
            const res = await apiRequest('/api/v1/payments/gateway', {
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            assert.equal(res.status, 403, 'Customer must receive 403 on gateway configuration');
        });

        test('Owner A can save valid gateway credentials (persisted encrypted, secrets omitted in response)', async () => {
            const res = await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    keyId: orgAKeyId,
                    keySecret: orgAKeySecret,
                    webhookSecret: orgAWebhookSecret,
                },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            const data = res.data.data;
            assert.equal(data.provider, 'RAZORPAY');
            assert.ok(data.maskedKeyId.includes('***'), 'Returned maskedKeyId must be masked');
            assert.equal(data.keySecret, undefined, 'Raw keySecret must NEVER be returned');
            assert.equal(data.encrypted_secret, undefined, 'Encrypted secret must NEVER be returned in response');
            assert.equal(data.encrypted_webhook_secret, undefined, 'Encrypted webhook secret must NEVER be returned');
            assert.equal(data.hasWebhookSecret, true);
            assert.equal(data.verificationStatus, 'UNVERIFIED', 'Freshly configured gateway must be UNVERIFIED');
            assert.equal(data.isActive, false, 'Freshly configured gateway must be inactive until verified');

            // Verify directly in DB that plaintext secret is NOT stored
            const dbCheck = await query(
                `SELECT key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status
                 FROM organization_payment_gateways
                 WHERE organization_id = $1`,
                [orgA.id]
            );
            assert.equal(dbCheck.rows.length, 1);
            const row = dbCheck.rows[0];
            assert.equal(row.key_id, orgAKeyId);
            assert.ok(row.encrypted_secret.startsWith('v1:'));
            assert.ok(!row.encrypted_secret.includes(orgAKeySecret), 'DB must not contain plaintext secret');
            assert.ok(row.encrypted_webhook_secret.startsWith('v1:'));
            assert.ok(!row.encrypted_webhook_secret.includes(orgAWebhookSecret), 'DB must not contain plaintext webhook secret');
            assert.equal(row.is_active, false);
            assert.equal(row.verification_status, 'UNVERIFIED');
        });

        test('GET /api/v1/payments/gateway returns masked credentials and never exposes secrets', async () => {
            const res = await apiRequest('/api/v1/payments/gateway', {
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });

            assert.equal(res.status, 200);
            const data = res.data.data;
            assert.equal(data.provider, 'RAZORPAY');
            assert.ok(data.maskedKeyId.includes('***'));
            assert.equal(data.keySecret, undefined);
            assert.equal(data.encrypted_secret, undefined);
            assert.equal(data.encrypted_webhook_secret, undefined);
        });

        test('Tenant isolation: Owner B cannot read or modify Org A gateway', async () => {
            // Owner B initially has no gateway
            const getB = await apiRequest('/api/v1/payments/gateway', {
                headers: { Authorization: `Bearer ${ownerBToken}` },
            });
            assert.equal(getB.status, 200);
            assert.equal(getB.data.data.isConfigured, false, 'Org B must not see Org A gateway');

            // Owner B configuring gateway does not affect Org A
            const postB = await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerBToken}` },
                body: {
                    keyId: orgBKeyId,
                    keySecret: orgBKeySecret,
                    webhookSecret: orgBWebhookSecret,
                },
            });
            assert.equal(postB.status, 200);

            // Re-check Org A in DB
            const checkA = await query(
                `SELECT key_id FROM organization_payment_gateways WHERE organization_id = $1`,
                [orgA.id]
            );
            assert.equal(checkA.rows[0].key_id, orgAKeyId, 'Org A gateway must remain untouched');
        });
    });

    // =========================================================================
    // 3. CREDENTIAL VERIFICATION FLOW
    // =========================================================================
    describe('3. Credential Verification Flow & Gateway Activation', () => {
        test('Unverified gateway cannot be manually toggled to active', async () => {
            const res = await apiRequest('/api/v1/payments/gateway/status', {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: { isActive: true },
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /Cannot activate an unverified gateway/i);
        });

        test('Verification with invalid credentials sets status to FAILED and keeps gateway inactive', async () => {
            // Save invalid credentials for Org B
            await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerBToken}` },
                body: {
                    keyId: 'invalid_key',
                    keySecret: 'invalid_secret',
                },
            });

            const verifyRes = await apiRequest('/api/v1/payments/gateway/verify', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerBToken}` },
            });

            assert.equal(verifyRes.status, 400);
            assert.equal(verifyRes.data.success, false);
            assert.match(verifyRes.data.message, /Gateway verification failed/i);

            const dbRow = (await query(
                `SELECT verification_status, is_active FROM organization_payment_gateways WHERE organization_id = $1`,
                [orgB.id]
            )).rows[0];
            assert.equal(dbRow.verification_status, 'FAILED');
            assert.equal(dbRow.is_active, false);
        });

        test('Verification with valid credentials marks VERIFIED and automatically activates gateway', async () => {
            // Re-save valid credentials for Org A
            await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    keyId: orgAKeyId,
                    keySecret: orgAKeySecret,
                    webhookSecret: orgAWebhookSecret,
                },
            });

            const verifyRes = await apiRequest('/api/v1/payments/gateway/verify', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });

            assert.equal(verifyRes.status, 200);
            assert.equal(verifyRes.data.success, true);
            assert.equal(verifyRes.data.data.verificationStatus, 'VERIFIED');
            assert.equal(verifyRes.data.data.isActive, true);

            const dbRow = (await query(
                `SELECT verification_status, is_active, verified_at FROM organization_payment_gateways WHERE organization_id = $1`,
                [orgA.id]
            )).rows[0];
            assert.equal(dbRow.verification_status, 'VERIFIED');
            assert.equal(dbRow.is_active, true);
            assert.ok(dbRow.verified_at !== null);
        });

        test('Modifying credentials on a verified gateway resets status to UNVERIFIED and deactivates it', async () => {
            const updateRes = await apiRequest('/api/v1/payments/gateway', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    keyId: orgAKeyId,
                    keySecret: `${orgAKeySecret}_rotated`,
                    webhookSecret: orgAWebhookSecret,
                },
            });

            assert.equal(updateRes.status, 200);
            assert.equal(updateRes.data.data.verificationStatus, 'UNVERIFIED');
            assert.equal(updateRes.data.data.isActive, false);

            // Re-verify so Org A has an active gateway for subsequent payment tests
            const reVerify = await apiRequest('/api/v1/payments/gateway/verify', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });
            assert.equal(reVerify.status, 200);
            assert.equal(reVerify.data.data.isActive, true);
        });
    });

    // =========================================================================
    // 4. DIRECT SERVICE PAYMENT FLOW & ZERO PLATFORM FALLBACK
    // =========================================================================
    describe('4. Direct Service Payment Flow & Zero Platform Fallback', () => {
        let invoiceA;
        let invoiceB;

        before(async () => {
            // Create invoice for Customer A in Org A
            invoiceA = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'HVAC Tune-up', quantity: 1, unitPrice: 1500 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [invoiceA.id]);

            // Create invoice for Customer B in Org B (Org B currently has FAILED/inactive gateway)
            invoiceB = await invoiceService.createInvoice({
                organizationId: orgB.id,
                customerId: customerB.id,
                items: [{ itemType: 'SERVICE', description: 'Solar Inspection', quantity: 1, unitPrice: 2000 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [invoiceB.id]);
        });

        test('Payment initiation fails safely without falling back to platform credentials when company gateway is inactive', async () => {
            // Customer B attempts to initiate payment for Org B's invoice
            const payRes = await apiRequest(`/api/v1/customer/invoices/${invoiceB.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerBToken}` },
            });

            assert.equal(payRes.status, 400);
            assert.equal(payRes.data.success, false);
            assert.match(
                payRes.data.message,
                /not have an active, verified payment gateway/i,
                'Must reject immediately without silently falling back to platform credentials'
            );
        });

        test('Payment initiation uses the company-specific keyId for active verified gateway', async () => {
            const payRes = await apiRequest(`/api/v1/customer/invoices/${invoiceA.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });

            assert.equal(payRes.status, 200);
            assert.equal(payRes.data.success, true);
            const orderData = payRes.data.data;
            assert.ok(orderData.orderId);
            assert.equal(orderData.keyId, orgAKeyId, 'Order must return Org A specific keyId, NOT platform keyId');
            assert.equal(orderData.keySecret, undefined, 'Secret must never be sent to frontend');
            assert.equal(orderData.currency, 'INR');
            assert.equal(orderData.invoiceNumber, invoiceA.invoice_number);
        });

        test('Customer cannot manipulate payment amount: server strictly enforces invoice balance due', async () => {
            // Even if client sends malicious payload, server calculates amount from DB
            const initRes = await apiRequest(`/api/v1/customer/invoices/${invoiceA.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
                body: { amount: 1 }, // Malicious attempt to pay ₹1
            });

            assert.equal(initRes.status, 200);
            const expectedAmountPaise = Math.round(parseFloat(invoiceA.total_amount) * 100);
            assert.equal(parseFloat(initRes.data.data.amount), parseFloat(invoiceA.total_amount));
            assert.equal(initRes.data.data.amountPaise, expectedAmountPaise, 'Server must enforce invoice balance amount');
        });

        test('Customer cannot pay another customer invoice (even within different organization)', async () => {
            const payCross = await apiRequest(`/api/v1/customer/invoices/${invoiceB.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });

            assert.equal(payCross.status, 404, 'Must return 404 when customer attempts to access other org invoice');
        });

        test('Customer portal invoice payment initiation endpoint uses customer-scoped SQL filter ($2 AND i.customer_id = $3)', async () => {
            const freshInv = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'SQL Regression Check', quantity: 1, unitPrice: 500 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [freshInv.id]);

            // 1. Customer portal payment route with customer authentication (passes customerId -> uses 3 params)
            const payRes = await apiRequest(`/api/v1/customer/invoices/${freshInv.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            assert.equal(payRes.status, 200);
            assert.equal(payRes.data.success, true);
            assert.ok(payRes.data.data.orderId);

            // 2. Direct service call without customerId (passes customerId = null -> uses 2 params without customerClause)
            const directRes = await paymentService.initiateRazorpayOrder({
                organizationId: orgA.id,
                invoiceId: freshInv.id,
                customerId: null,
            });
            assert.ok(directRes.orderId);
            assert.equal(directRes.invoiceNumber, freshInv.invoice_number);

            // 3. Customer B (different customer) cannot initiate payment for Customer A's invoice (returns 404)
            const forbiddenRes = await apiRequest(`/api/v1/customer/invoices/${freshInv.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerBToken}` },
            });
            assert.equal(forbiddenRes.status, 404);
        });

        test('Client payment verification succeeds with valid signature signed with Org A secret', async () => {
            // Initiate order
            const initRes = await apiRequest(`/api/v1/customer/invoices/${invoiceA.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            assert.equal(initRes.status, 200);
            const { orderId } = initRes.data.data;

            // Generate mock payment id and valid signature using Org A's rotated secret (which was re-verified)
            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { keySecret } = gatewayRow.getDecryptedCredentials();

            const paymentId = `pay_orgA_${Date.now()}`;
            const validSignature = crypto
                .createHmac('sha256', keySecret)
                .update(`${orderId}|${paymentId}`)
                .digest('hex');

            const verifyRes = await apiRequest(`/api/v1/customer/invoices/${invoiceA.id}/verify-payment`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
                body: {
                    razorpayOrderId: orderId,
                    razorpayPaymentId: paymentId,
                    razorpaySignature: validSignature,
                },
            });

            assert.equal(verifyRes.status, 200);
            assert.equal(verifyRes.data.success, true);
            assert.equal(verifyRes.data.data.status, 'CAPTURED');

            // Verify invoice transitioned to PAID
            const invCheck = await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [invoiceA.id]);
            assert.equal(invCheck.rows[0].status, 'PAID');
            assert.equal(parseFloat(invCheck.rows[0].balance_due), 0);
        });

        test('Client payment verification rejects signature signed with the wrong organization secret', async () => {
            // Create fresh invoice in Org A
            const freshInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Testing Cross Secret Signature', quantity: 1, unitPrice: 800 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [freshInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${freshInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            const { orderId } = initRes.data.data;
            const paymentId = `pay_cross_${Date.now()}`;

            // Sign using Org B's secret instead of Org A's secret
            const crossOrgSignature = crypto
                .createHmac('sha256', 'wrong_org_b_secret')
                .update(`${orderId}|${paymentId}`)
                .digest('hex');

            const verifyRes = await apiRequest(`/api/v1/customer/invoices/${freshInvoice.id}/verify-payment`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
                body: {
                    razorpayOrderId: orderId,
                    razorpayPaymentId: paymentId,
                    razorpaySignature: crossOrgSignature,
                },
            });

            assert.equal(verifyRes.status, 400);
            assert.equal(verifyRes.data.success, false);
            assert.match(verifyRes.data.message, /Invalid payment signature/i);
        });

        test('Payment capture executes database UPDATE using payment.id without ReferenceError', async () => {
            const freshInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Capture Reference Check', quantity: 1, unitPrice: 350 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [freshInvoice.id]);

            const orderRes = await paymentService.initiateRazorpayOrder({
                organizationId: orgA.id,
                invoiceId: freshInvoice.id,
                customerId: customerA.id,
            });

            const paymentBefore = (await query(`SELECT id, status FROM payments WHERE gateway_order_id = $1`, [orderRes.orderId])).rows[0];
            assert.ok(paymentBefore, 'Payment record must exist before capture');
            assert.equal(paymentBefore.status, 'CREATED');

            const testPaymentId = `pay_ref_check_${Date.now()}`;
            const testSignature = 'mock_valid_signature_hash_123';

            const captureResult = await paymentService.capturePaymentRecord({
                organizationId: orgA.id,
                gatewayOrderId: orderRes.orderId,
                gatewayPaymentId: testPaymentId,
                gatewaySignature: testSignature,
                paymentMethod: 'RAZORPAY',
                notes: 'Testing capture payment.id parameter reference',
                customerId: customerA.id,
            });

            assert.equal(captureResult.payment.id, paymentBefore.id, 'Captured payment ID must match original payment record');
            assert.equal(captureResult.payment.status, 'CAPTURED');
            assert.equal(captureResult.payment.gateway_payment_id, testPaymentId);
            assert.equal(captureResult.payment.organization_id, orgA.id);
            assert.ok(captureResult.payment.receipt_number);

            // Verify in DB directly
            const paymentDb = (await query(`SELECT id, status, organization_id, receipt_number FROM payments WHERE id = $1`, [paymentBefore.id])).rows[0];
            assert.equal(paymentDb.status, 'CAPTURED');
            assert.equal(paymentDb.organization_id, orgA.id);
            assert.equal(paymentDb.id, paymentBefore.id);

            const invoiceDb = (await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [freshInvoice.id])).rows[0];
            assert.equal(invoiceDb.status, 'PAID');
            assert.equal(parseFloat(invoiceDb.balance_due), 0);
        });
    });

    // =========================================================================
    // 5. WEBHOOK SECURITY & TENANT ISOLATION
    // =========================================================================
    describe('5. Webhook Security, Signature Verification & Idempotency', () => {
        let webhookInvoice;
        let webhookOrderId;
        let webhookPaymentId;

        before(async () => {
            webhookInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Webhook Payment Test', quantity: 1, unitPrice: 1200 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [webhookInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${webhookInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            webhookOrderId = initRes.data.data.orderId;
            webhookPaymentId = `pay_webhook_${Date.now()}`;
        });

        test('Webhook rejects request missing x-razorpay-signature header', async () => {
            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                body: { event: 'payment.captured' },
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /Missing x-razorpay-signature/i);
        });

        test('Webhook rejects signature signed with invalid or wrong secret', async () => {
            const body = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: webhookPaymentId,
                            order_id: webhookOrderId,
                            amount: Math.round(parseFloat(webhookInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(body);
            const invalidSignature = crypto
                .createHmac('sha256', 'completely_wrong_webhook_secret')
                .update(rawBodyStr)
                .digest('hex');

            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': invalidSignature,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /signature verification failed/i);

            // Assert no payment or invoice mutation occurred
            const invRow = (await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [webhookInvoice.id])).rows[0];
            assert.equal(invRow.status, 'PENDING_PAYMENT');
            assert.equal(parseFloat(invRow.balance_due), parseFloat(webhookInvoice.total_amount));
            const pRow = (await query(`SELECT status FROM payments WHERE invoice_id = $1`, [webhookInvoice.id])).rows[0];
            assert.notEqual(pRow.status, 'CAPTURED');
        });

        test('Webhook rejects signature signed with API key secret instead of dedicated webhook secret (zero fallback)', async () => {
            const freshInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Zero Fallback Test', quantity: 1, unitPrice: 1500 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [freshInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${freshInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            const orderId = initRes.data.data.orderId;
            const paymentId = `pay_nofallback_${Date.now()}`;

            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { keySecret } = gatewayRow.getDecryptedCredentials();

            const body = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: paymentId,
                            order_id: orderId,
                            amount: Math.round(parseFloat(freshInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(body);
            // Sign using API key secret to verify it is NEVER accepted as webhook secret fallback
            const apiKeySignature = crypto
                .createHmac('sha256', keySecret)
                .update(rawBodyStr)
                .digest('hex');

            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': apiKeySignature,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /signature verification failed/i);

            // Assert no mutation
            const invRow = (await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [freshInvoice.id])).rows[0];
            assert.equal(invRow.status, 'PENDING_PAYMENT');
            assert.equal(parseFloat(invRow.balance_due), parseFloat(freshInvoice.total_amount));
            const pRow = (await query(`SELECT status FROM payments WHERE invoice_id = $1`, [freshInvoice.id])).rows[0];
            assert.notEqual(pRow.status, 'CAPTURED');
        });

        test('Webhook fails safely with 400 when organization has no dedicated webhook secret configured (never falls back to keySecret)', async () => {
            // Temporarily set Org A's webhook secret to NULL
            await query(
                `UPDATE organization_payment_gateways SET encrypted_webhook_secret = NULL WHERE organization_id = $1`,
                [orgA.id]
            );

            const noSecretInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Missing Webhook Secret Test', quantity: 1, unitPrice: 700 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [noSecretInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${noSecretInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            const orderId = initRes.data.data.orderId;
            const paymentId = `pay_nosecret_${Date.now()}`;

            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { keySecret } = gatewayRow.getDecryptedCredentials();

            const body = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: paymentId,
                            order_id: orderId,
                            amount: Math.round(parseFloat(noSecretInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(body);
            // Sign using keySecret to prove API key secret is NEVER accepted as fallback
            const sig = crypto
                .createHmac('sha256', keySecret)
                .update(rawBodyStr)
                .digest('hex');

            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': sig,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /Dedicated webhook secret is not configured/i);

            // Assert no mutation
            const invRow = (await query(`SELECT status FROM invoices WHERE id = $1`, [noSecretInvoice.id])).rows[0];
            assert.equal(invRow.status, 'PENDING_PAYMENT');
            const pRow = (await query(`SELECT status FROM payments WHERE invoice_id = $1`, [noSecretInvoice.id])).rows[0];
            assert.notEqual(pRow.status, 'CAPTURED');

            // Restore Org A's webhook secret
            const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
            await query(
                `UPDATE organization_payment_gateways SET encrypted_webhook_secret = $1 WHERE organization_id = $2`,
                [encryptGatewaySecret(orgAWebhookSecret), orgA.id]
            );
        });

        test('Webhook rejects mismatched gatewayPaymentId and gatewayOrderId without mutating payment or invoice state', async () => {
            const mismatchInvoice = await invoiceService.createInvoice({
                organizationId: orgA.id,
                customerId: customerA.id,
                items: [{ itemType: 'SERVICE', description: 'Mismatch Test', quantity: 1, unitPrice: 950 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [mismatchInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${mismatchInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerAToken}` },
            });
            const validOrderId = initRes.data.data.orderId;
            const validPaymentRecord = (await query(`SELECT id FROM payments WHERE gateway_order_id = $1`, [validOrderId])).rows[0];

            // Assign a gateway_payment_id to this payment in DB to test dual identifier consistency check
            const assignedPaymentId = `pay_assigned_${Date.now()}`;
            await query(`UPDATE payments SET gateway_payment_id = $1 WHERE id = $2`, [assignedPaymentId, validPaymentRecord.id]);

            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { webhookSecret } = gatewayRow.getDecryptedCredentials();

            // Webhook payload provides assignedPaymentId but a DIFFERENT, mismatched order_id
            const mismatchedBody = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: assignedPaymentId,
                            order_id: 'order_completely_different_999',
                            amount: Math.round(parseFloat(mismatchInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(mismatchedBody);
            const sig = crypto
                .createHmac('sha256', webhookSecret)
                .update(rawBodyStr)
                .digest('hex');

            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': sig,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 400);
            assert.match(res.data.message, /Mismatched payment identifiers/i);

            // Assert no mutation occurred
            const invRow = (await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [mismatchInvoice.id])).rows[0];
            assert.equal(invRow.status, 'PENDING_PAYMENT');
            assert.equal(parseFloat(invRow.balance_due), parseFloat(mismatchInvoice.total_amount));
            const pRow = (await query(`SELECT status FROM payments WHERE id = $1`, [validPaymentRecord.id])).rows[0];
            assert.notEqual(pRow.status, 'CAPTURED');
        });

        test('Webhook verified using organization-specific webhook secret captures payment and settles invoice', async () => {
            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { webhookSecret } = gatewayRow.getDecryptedCredentials();
            assert.ok(webhookSecret, 'Org A must have dedicated webhook secret configured');

            const body = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: webhookPaymentId,
                            order_id: webhookOrderId,
                            amount: Math.round(parseFloat(webhookInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(body);
            const validSignature = crypto
                .createHmac('sha256', webhookSecret)
                .update(rawBodyStr)
                .digest('hex');

            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': validSignature,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.equal(res.data.invoiceStatus, 'PAID');

            // Confirm invoice in DB
            const invRow = (await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [webhookInvoice.id])).rows[0];
            assert.equal(invRow.status, 'PAID');
            assert.equal(parseFloat(invRow.balance_due), 0);
        });

        test('Duplicate webhook delivery is idempotent and does not duplicate payments or double settle', async () => {
            const gatewayRow = await organizationGatewayService.getActiveGateway(orgA.id);
            const { webhookSecret } = gatewayRow.getDecryptedCredentials();
            assert.ok(webhookSecret, 'Org A must have dedicated webhook secret configured');

            const body = {
                event: 'payment.captured',
                payload: {
                    payment: {
                        entity: {
                            id: webhookPaymentId,
                            order_id: webhookOrderId,
                            amount: Math.round(parseFloat(webhookInvoice.total_amount) * 100),
                            status: 'captured',
                        },
                    },
                },
            };
            const rawBodyStr = JSON.stringify(body);
            const validSignature = crypto
                .createHmac('sha256', webhookSecret)
                .update(rawBodyStr)
                .digest('hex');

            // Check payment records count before
            const countBefore = parseInt(
                (await query(`SELECT COUNT(*) as cnt FROM payments WHERE invoice_id = $1`, [webhookInvoice.id])).rows[0].cnt,
                10
            );

            // Replay same webhook
            const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
                method: 'POST',
                headers: {
                    'x-razorpay-signature': validSignature,
                },
                body: rawBodyStr,
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.idempotent, true);

            // Check payment records count after
            const countAfter = parseInt(
                (await query(`SELECT COUNT(*) as cnt FROM payments WHERE invoice_id = $1`, [webhookInvoice.id])).rows[0].cnt,
                10
            );
            assert.equal(countBefore, countAfter, 'Payment record count must not increase on webhook replay');
        });

        test('Teardown safety: eventBus and queueService drain all active notification tasks prior to pool closure', async () => {
            await eventBus.drain();
            await queueService.drain();

            const deliveries = await query(
                `SELECT id, status, channel FROM notification_deliveries WHERE organization_id = $1`,
                [orgA.id]
            );
            assert.ok(Array.isArray(deliveries.rows));
            for (const d of deliveries.rows) {
                assert.ok(['SENT', 'DELIVERED', 'FAILED', 'QUEUED'].includes(d.status));
            }
        });
    });
});
