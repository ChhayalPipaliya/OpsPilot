const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const razorpayService = require('../src/services/razorpayService');
const env = require('../src/config/env');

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

    const data = await response.json().catch(() => ({}));
    return {
        status: response.status,
        headers: response.headers,
        data,
    };
}

describe('OpsPilot Phase 6 — Invoicing, Razorpay Payments, Webhooks, Receipts & Reconciliation Tests', () => {
    let tenantA;
    let tenantB;
    let adminTokenA;
    let adminTokenB;
    let customerA;
    let jobA;
    let serviceA;
    let invoiceA;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        const timestamp = Date.now();

        tenantA = await authService.register({
            businessName: `Phase6 Billing Org A ${timestamp}`,
            businessType: 'ac_hvac',
            ownerName: 'Vikram Dispatcher A',
            email: `vikram.p6a.${timestamp}@opspilot.local`,
            password: 'Password123!',
            phone: '+919988776655',
        });
        adminTokenA = tenantA.accessToken;

        tenantB = await authService.register({
            businessName: `Phase6 Billing Org B ${timestamp}`,
            businessType: 'solar',
            ownerName: 'Ananya Dispatcher B',
            email: `ananya.p6b.${timestamp}@opspilot.local`,
            password: 'Password123!',
            phone: '+919988776656',
        });
        adminTokenB = tenantB.accessToken;

        customerA = await customerService.createCustomer({
            organizationId: tenantA.organization.id,
            data: {
                name: 'Priya Sharma',
                email: `priya.${timestamp}@gmail.com`,
                phone: '+919876543210',
                addressLine1: '42 MG Road, Bengaluru, Karnataka',
            },
        });

        const btRes = await query(`SELECT id FROM business_types WHERE key = 'ac_hvac' LIMIT 1`);
        const businessTypeId = btRes.rows[0].id;

        const svcRes = await query(
            `INSERT INTO services (business_type_id, name, key, estimated_duration_minutes, base_price)
       VALUES ($1, 'Complete HVAC Service & Overhaul', 'hvac_overhaul_${timestamp}', 90, 1500.00)
       RETURNING *`,
            [businessTypeId]
        );
        serviceA = svcRes.rows[0];

        const jobRes = await query(
            `INSERT INTO jobs (
        organization_id, customer_id, service_id, job_number, title, status, priority,
        scheduled_at, started_at, completed_at
      ) VALUES ($1, $2, $3, 'JOB-P6-001', 'HVAC Overhaul & AC Filter', 'COMPLETED', 'HIGH',
        NOW(), NOW() - INTERVAL '2 hours', NOW())
      RETURNING *`,
            [tenantA.organization.id, customerA.id, serviceA.id]
        );
        jobA = jobRes.rows[0];

        await query(
            `INSERT INTO job_parts_used (organization_id, job_id, part_name, part_code, quantity, unit_cost)
       VALUES ($1, $2, 'AC Dual Capacitor 45+5uF', 'CAP-455', 1, 450.00),
              ($1, $2, 'R-410A Refrigerant (kg)', 'GAS-R410', 2, 350.00)`,
            [tenantA.organization.id, jobA.id]
        );

        // Configure active verified gateway for tenant A (required by Phase 2C direct payments)
        const { encryptCredential } = require('../src/utils/gatewayEncryption');
        await query(
            `INSERT INTO organization_payment_gateways (
        organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status, verified_at
      ) VALUES ($1, 'RAZORPAY', $2, $3, $4, true, 'VERIFIED', NOW())
      ON CONFLICT (organization_id, provider) DO UPDATE SET is_active = true, verification_status = 'VERIFIED', verified_at = NOW()`,
            [tenantA.organization.id, 'rzp_test_p6_key', encryptCredential('p6_secret_key'), encryptCredential(env.RAZORPAY.WEBHOOK_SECRET)]
        );
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        if (tenantA?.organization?.id) {
            await query(`DELETE FROM organization_payment_gateways WHERE organization_id = $1`, [tenantA.organization.id]);
        }
    });

    test('Step 1 & 2: POST /api/v1/invoices/from-job/:jobId - generates draft invoice from completed job with parts', async () => {
        const res = await apiRequest(`/api/v1/invoices/from-job/${jobA.id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.data.success, true);
        invoiceA = res.data.data;

        assert.ok(invoiceA.id);
        assert.strictEqual(invoiceA.status, 'DRAFT');
        assert.strictEqual(invoiceA.job_id, jobA.id);
        assert.strictEqual(invoiceA.customer_id, customerA.id);
        assert.strictEqual(parseFloat(invoiceA.subtotal), 2650.00);
        assert.strictEqual(parseFloat(invoiceA.tax_amount), 477.00);
        assert.strictEqual(parseFloat(invoiceA.total_amount), 3127.00);
        assert.strictEqual(parseFloat(invoiceA.balance_due), 3127.00);
        assert.strictEqual(invoiceA.items.length, 3);
    });

    test('Calling generateFromJob again returns the existing active invoice idempotently', async () => {
        const res = await apiRequest(`/api/v1/invoices/from-job/${jobA.id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.data.data.id, invoiceA.id);
    });

    test('PUT /api/v1/invoices/:id - allows editing draft invoice line items and discounts', async () => {
        const updatedItems = [
            ...invoiceA.items.map((i) => ({
                itemType: i.item_type,
                description: i.description,
                quantity: i.quantity,
                unitPrice: i.unit_price,
            })),
            {
                itemType: 'CUSTOM_LABOR',
                description: 'Coil chemical cleansing add-on',
                quantity: 1,
                unitPrice: 350.00,
            },
        ];

        const res = await apiRequest(`/api/v1/invoices/${invoiceA.id}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: {
                items: updatedItems,
                taxRate: 18.0,
                discountAmount: 100.00,
            },
        });

        assert.strictEqual(res.status, 200);
        const updated = res.data.data;
        assert.strictEqual(parseFloat(updated.subtotal), 3000.00);
        assert.strictEqual(parseFloat(updated.tax_amount), 540.00);
        assert.strictEqual(parseFloat(updated.total_amount), 3440.00);
        assert.strictEqual(parseFloat(updated.balance_due), 3440.00);

        invoiceA = updated;
    });

    test('Step 3: POST /api/v1/invoices/:id/finalize - generates official sequential invoice number and locks items', async () => {
        const res = await apiRequest(`/api/v1/invoices/${invoiceA.id}/finalize`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        const finalized = res.data.data;

        assert.strictEqual(finalized.status, 'PENDING_PAYMENT');
        assert.ok(finalized.finalized_at);
        assert.match(finalized.invoice_number, /^INV-\d{4}-\d{4}$/);

        invoiceA = finalized;
    });

    test('Attempting to edit a finalized invoice returns 400 Bad Request', async () => {
        const res = await apiRequest(`/api/v1/invoices/${invoiceA.id}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: { notes: 'Should not allow editing' },
        });

        assert.strictEqual(res.status, 400);
        assert.match(res.data.message, /Only draft invoices can be edited/i);
    });

    let orderData;
    test('Step 4: POST /api/v1/payments/razorpay/order - creates Razorpay order and tracks payment in CREATED status', async () => {
        const res = await apiRequest('/api/v1/payments/razorpay/order', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: { invoiceId: invoiceA.id },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        orderData = res.data.data;

        assert.ok(orderData.orderId);
        assert.ok(orderData.paymentId);
        assert.strictEqual(orderData.currency, 'INR');
        assert.strictEqual(orderData.amount, parseFloat(invoiceA.balance_due));
        assert.strictEqual(orderData.amountPaise, Math.round(parseFloat(invoiceA.balance_due) * 100));
        assert.strictEqual(orderData.invoiceNumber, invoiceA.invoice_number);
    });

    test('Step 5, 7, 8, 9: POST /api/v1/payments/razorpay/verify - rejects invalid signature', async () => {
        const res = await apiRequest('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: {
                invoiceId: invoiceA.id,
                razorpayOrderId: orderData.orderId,
                razorpayPaymentId: 'pay_test_invalid_123',
                razorpaySignature: 'invalid_hex_signature_1234567890abcdef1234567890abcdef',
            },
        });

        assert.strictEqual(res.status, 400);
        assert.match(res.data.message, /Invalid payment signature/i);
    });

    test('Step 6 & 7: POST /api/v1/payments/webhook/razorpay - rejects unauthenticated webhook without valid HMAC signature', async () => {
        const webhookPayload = JSON.stringify({
            event: 'payment.captured',
            payload: { payment: { entity: { id: 'pay_fake_123', order_id: orderData.orderId } } },
        });

        const res = await apiRequest('/api/v1/payments/webhook/razorpay', {
            method: 'POST',
            headers: {
                'x-razorpay-signature': 'tampered_signature',
            },
            body: webhookPayload,
        });

        assert.strictEqual(res.status, 400);
        assert.match(res.data.message, /signature/i);
    });

    test('Step 5, 7, 8, 9: POST /api/v1/payments/razorpay/verify - verifies valid signature, captures payment, sets INVOICE PAID', async () => {
        const mockPaymentId = `pay_${Date.now().toString().slice(-8)}`;
        const validSignature = razorpayService.generatePaymentSignature(orderData.orderId, mockPaymentId, 'p6_secret_key');

        const res = await apiRequest('/api/v1/payments/razorpay/verify', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: {
                invoiceId: invoiceA.id,
                razorpayOrderId: orderData.orderId,
                razorpayPaymentId: mockPaymentId,
                razorpaySignature: validSignature,
            },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        const { payment, invoice } = res.data.data;

        assert.strictEqual(payment.status, 'CAPTURED');
        assert.strictEqual(payment.gateway_payment_id, mockPaymentId);
        assert.ok(payment.receipt_number);
        assert.match(payment.receipt_number, /^REC-\d{4}-\d{4}$/);

        assert.strictEqual(invoice.status, 'PAID');
        assert.strictEqual(parseFloat(invoice.balance_due), 0);
        assert.ok(invoice.paid_at);
    });

    test('Step 6, 7, 8: POST /api/v1/payments/webhook/razorpay - processes valid webhook and handles idempotency', async () => {
        const freshJobRes = await query(
            `INSERT INTO jobs (
        organization_id, customer_id, service_id, job_number, title, status, priority,
        scheduled_at, started_at, completed_at
      ) VALUES ($1, $2, $3, 'JOB-P6-WEBHOOK', 'AC Gas Refill', 'COMPLETED', 'MEDIUM',
        NOW(), NOW(), NOW())
      RETURNING *`,
            [tenantA.organization.id, customerA.id, serviceA.id]
        );

        const invRes = await apiRequest(`/api/v1/invoices/from-job/${freshJobRes.rows[0].id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });
        const webhookInvoice = invRes.data.data;

        await apiRequest(`/api/v1/invoices/${webhookInvoice.id}/finalize`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        const orderRes = await apiRequest('/api/v1/payments/razorpay/order', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: { invoiceId: webhookInvoice.id },
        });
        const webhookOrder = orderRes.data.data;

        const webhookPaymentId = `pay_hook_${Date.now()}`;
        const webhookBodyObj = {
            entity: 'event',
            account_id: 'acc_opspilot',
            event: 'payment.captured',
            contains: ['payment'],
            payload: {
                payment: {
                    entity: {
                        id: webhookPaymentId,
                        entity: 'payment',
                        amount: webhookOrder.amountPaise,
                        currency: 'INR',
                        status: 'captured',
                        order_id: webhookOrder.orderId,
                    },
                },
            },
            created_at: Math.floor(Date.now() / 1000),
        };

        const rawBodyString = JSON.stringify(webhookBodyObj);
        const validWebhookSig = razorpayService.generateWebhookSignature(rawBodyString);

        const hookRes1 = await apiRequest('/api/v1/payments/webhook/razorpay', {
            method: 'POST',
            headers: {
                'x-razorpay-signature': validWebhookSig,
            },
            body: rawBodyString,
        });

        assert.strictEqual(hookRes1.status, 200);
        assert.strictEqual(hookRes1.data.success, true);
        assert.strictEqual(hookRes1.data.invoiceStatus, 'PAID');

        const hookRes2 = await apiRequest('/api/v1/payments/webhook/razorpay', {
            method: 'POST',
            headers: {
                'x-razorpay-signature': validWebhookSig,
            },
            body: rawBodyString,
        });

        assert.strictEqual(hookRes2.status, 200);
        assert.strictEqual(hookRes2.data.idempotent, true);
    });

    let cashPaymentId;
    test('POST /api/v1/payments/cash - records on-site cash payment and issues receipt', async () => {
        const cashJobRes = await query(
            `INSERT INTO jobs (
        organization_id, customer_id, service_id, job_number, title, status, priority,
        scheduled_at, started_at, completed_at
      ) VALUES ($1, $2, $3, 'JOB-P6-CASH', 'Emergency Drainage Fix', 'COMPLETED', 'URGENT',
        NOW(), NOW(), NOW())
      RETURNING *`,
            [tenantA.organization.id, customerA.id, serviceA.id]
        );

        const invRes = await apiRequest(`/api/v1/invoices/from-job/${cashJobRes.rows[0].id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });
        const cashInvoice = invRes.data.data;

        await apiRequest(`/api/v1/invoices/${cashInvoice.id}/finalize`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        const payRes = await apiRequest('/api/v1/payments/cash', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenA}` },
            body: {
                invoiceId: cashInvoice.id,
                amount: cashInvoice.total_amount,
                notes: 'Cash collected by field technician on-site',
            },
        });

        assert.strictEqual(payRes.status, 200);
        assert.strictEqual(payRes.data.success, true);
        const { payment, invoice } = payRes.data.data;

        assert.strictEqual(payment.payment_method, 'CASH');
        assert.strictEqual(payment.status, 'CAPTURED');
        assert.ok(payment.receipt_number);
        assert.strictEqual(invoice.status, 'PAID');
        assert.strictEqual(parseFloat(invoice.balance_due), 0);

        cashPaymentId = payment.id;
    });

    test('Step 10: GET /api/v1/payments/:id/receipt - retrieves complete printable digital receipt', async () => {
        const res = await apiRequest(`/api/v1/payments/${cashPaymentId}/receipt`, {
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        const receipt = res.data.data;

        assert.ok(receipt.receiptNumber);
        assert.strictEqual(receipt.paymentMethod, 'CASH');
        assert.strictEqual(receipt.customer.name, 'Priya Sharma');
        assert.ok(receipt.organization.name);
        assert.ok(receipt.lineItems.length > 0);
        assert.strictEqual(receipt.financials.isFullyPaid, true);
    });

    test('Step 11: GET /api/v1/payments/reconciliation/summary - aggregates online vs cash metrics and ledger status', async () => {
        const res = await apiRequest('/api/v1/payments/reconciliation/summary', {
            headers: { Authorization: `Bearer ${adminTokenA}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        const { metrics, settlementLedger, recentSettledPayments } = res.data.data;

        assert.ok(metrics.totalInvoiced > 0);
        assert.ok(metrics.totalCollected > 0);
        assert.ok(metrics.onlineCollected > 0);
        assert.ok(metrics.cashCollected > 0);
        assert.strictEqual(metrics.totalCollected, metrics.onlineCollected + metrics.cashCollected);
        assert.ok(metrics.estimatedGatewayFees >= 0);
        assert.strictEqual(settlementLedger.reconciliationStatus, 'BALANCED');
        assert.ok(recentSettledPayments.length > 0);
    });

    test('Tenant Isolation: Tenant B cannot access or pay Tenant A invoices', async () => {
        const getRes = await apiRequest(`/api/v1/invoices/${invoiceA.id}`, {
            headers: { Authorization: `Bearer ${adminTokenB}` },
        });
        assert.strictEqual(getRes.status, 404);

        const payRes = await apiRequest('/api/v1/payments/razorpay/order', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminTokenB}` },
            body: { invoiceId: invoiceA.id },
        });
        assert.strictEqual(payRes.status, 404);
    });

    after(async () => {
        if (server) await new Promise((r) => server.close(r));
        const { closeDbPool } = require('../src/config/db');
        const { closeRedisClient } = require('../src/config/redis');
        await closeRedisClient().catch(() => { });
        await closeDbPool().catch(() => { });
    });
});