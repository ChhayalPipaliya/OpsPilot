const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const invoiceService = require('../src/services/invoiceService');
const razorpayService = require('../src/services/razorpayService');
const { hashPassword } = require('../src/utils/password');
const organizationGatewayService = require('../src/services/organizationGatewayService');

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

describe('STEP 7 — CUSTOMER INVOICE & PAYMENT', () => {
    let org1;
    let org2;
    let ownerToken1;
    let customer1;
    let customer1Token;
    let customer1b;
    let customer1bToken;
    let customer2;
    let customer2Token;

    let invoiceUnpaid;
    let invoicePartiallyPaid;
    let invoicePaid;
    let invoiceCustomer1b;
    let invoiceOrg2;

    const ts = Date.now();

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const reg1 = await authService.register({
            businessName: `Apex Cooling Step7 ${ts}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${ts}@step7test.com`,
            phone: '+91 98200 70001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        await organizationGatewayService.saveGatewayConfig({
            organizationId: org1.id,
            keyId: razorpayService.keyId || 'rzp_test_dummyKeyId123',
            keySecret: razorpayService.keySecret || 'dummyKeySecret12345678',
        });
        await organizationGatewayService.verifyGatewayCredentials({ organizationId: org1.id });

        const reg2 = await authService.register({
            businessName: `PureFlow Water Step7 ${ts}`,
            ownerName: 'PureFlow Owner',
            email: `pureflow_owner_${ts}@step7test.com`,
            phone: '+91 98200 70002',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org2 = reg2.organization;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Priya Sharma',
                email: `priya_${ts}@step7test.com`,
                phone: '+91 98200 70010',
                addressLine1: 'Flat 401, Galaxy Heights',
                city: 'Surat',
            },
        });

        const custPw = await hashPassword('CustomerPass123!');
        await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')`,
            [org1.id, customer1.id, `priya_${ts}@step7test.com`, custPw]
        );

        const cust1Login = await customerPortalService.login({
            email: `priya_${ts}@step7test.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1Token = cust1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Vikram Mehta',
                email: `vikram_${ts}@step7test.com`,
                phone: '+91 98200 70011',
                addressLine1: 'Villa 12, Green Acres',
                city: 'Surat',
            },
        });

        await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')`,
            [org1.id, customer1b.id, `vikram_${ts}@step7test.com`, custPw]
        );

        const cust1bLogin = await customerPortalService.login({
            email: `vikram_${ts}@step7test.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1bToken = cust1bLogin.accessToken;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Ananya Rao',
                email: `ananya_${ts}@step7test.com`,
                phone: '+91 98200 70012',
                addressLine1: 'B-204, Riverview Apartments',
                city: 'Surat',
            },
        });

        await query(
            `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')`,
            [org2.id, customer2.id, `ananya_${ts}@step7test.com`, custPw]
        );

        const cust2Login = await customerPortalService.login({
            email: `ananya_${ts}@step7test.com`,
            password: 'CustomerPass123!',
            organizationId: org2.id,
        });
        customer2Token = cust2Login.accessToken;

        invoiceUnpaid = await invoiceService.createInvoice({
            organizationId: org1.id,
            customerId: customer1.id,
            items: [
                { itemType: 'SERVICE', description: 'AC Annual Overhaul Service', quantity: 1, unitPrice: 2000 },
            ],
            taxRate: 18,
            notes: 'Standard payment terms 15 days.',
        });
        await query(
            `UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`,
            [invoiceUnpaid.id]
        );

        invoicePartiallyPaid = await invoiceService.createInvoice({
            organizationId: org1.id,
            customerId: customer1.id,
            items: [
                { itemType: 'SERVICE', description: 'Compressor Replacement Labour', quantity: 1, unitPrice: 3000 },
            ],
            taxRate: 18,
            notes: 'Partial payment made on-site.',
        });
        await query(
            `UPDATE invoices SET status = 'PARTIALLY_PAID', balance_due = 2000.00, finalized_at = NOW() WHERE id = $1`,
            [invoicePartiallyPaid.id]
        );
        await query(
            `INSERT INTO payments (
                organization_id, invoice_id, customer_id, payment_method, amount, currency, status, receipt_number, captured_at
            ) VALUES ($1, $2, $3, 'CASH', 1540.00, 'INR', 'CAPTURED', $4, NOW() - INTERVAL '1 hour')`,
            [org1.id, invoicePartiallyPaid.id, customer1.id, `REC-PART-${ts}`]
        );

        invoicePaid = await invoiceService.createInvoice({
            organizationId: org1.id,
            customerId: customer1.id,
            items: [
                { itemType: 'SERVICE', description: 'Filter Replacement & Gas Refill', quantity: 1, unitPrice: 1000 },
            ],
            taxRate: 18,
        });
        await query(
            `UPDATE invoices SET status = 'PAID', balance_due = 0.00, paid_at = NOW(), finalized_at = NOW() WHERE id = $1`,
            [invoicePaid.id]
        );
        await query(
            `INSERT INTO payments (
                organization_id, invoice_id, customer_id, payment_method, amount, currency, status, receipt_number, captured_at
            ) VALUES ($1, $2, $3, 'RAZORPAY', 1180.00, 'INR', 'CAPTURED', $4, NOW() - INTERVAL '2 hours')`,
            [org1.id, invoicePaid.id, customer1.id, `REC-PAID-${ts}`]
        );

        invoiceCustomer1b = await invoiceService.createInvoice({
            organizationId: org1.id,
            customerId: customer1b.id,
            items: [
                { itemType: 'SERVICE', description: 'Customer 1b Duct Cleaning', quantity: 1, unitPrice: 1500 },
            ],
            taxRate: 18,
        });

        invoiceOrg2 = await invoiceService.createInvoice({
            organizationId: org2.id,
            customerId: customer2.id,
            items: [
                { itemType: 'SERVICE', description: 'RO Membrane Service', quantity: 1, unitPrice: 1200 },
            ],
            taxRate: 18,
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    describe('1. Invoice Listing & Filtering', () => {
        test('Customer can list their own invoices with pagination', async () => {
            const res = await apiRequest('/api/v1/customer/invoices', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            assert.ok(res.data.success);
            const items = res.data.data.items || res.data.data;
            assert.ok(Array.isArray(items));
            assert.ok(items.length >= 3);

            for (const item of items) {
                assert.equal(item.customer_id, customer1.id);
                assert.equal(item.organization_id, org1.id);
            }
        });

        test('Customer cannot see invoices of another customer in the same organization', async () => {
            const res = await apiRequest('/api/v1/customer/invoices', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const items = res.data.data.items || res.data.data;
            const hasCust1bInvoice = items.some((i) => i.id === invoiceCustomer1b.id);
            assert.equal(hasCust1bInvoice, false, 'Customer 1 must not see Customer 1b invoice');
        });

        test('Customer cannot see invoices from another organization', async () => {
            const res = await apiRequest('/api/v1/customer/invoices', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const items = res.data.data.items || res.data.data;
            const hasOrg2Invoice = items.some((i) => i.id === invoiceOrg2.id);
            assert.equal(hasOrg2Invoice, false, 'Customer 1 must not see Org 2 invoice');
        });

        test('Customer can filter invoices by UNPAID status', async () => {
            const res = await apiRequest('/api/v1/customer/invoices?status=UNPAID', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const items = res.data.data.items || res.data.data;
            assert.ok(items.length >= 2, 'Should include both PENDING_PAYMENT and PARTIALLY_PAID');
            for (const item of items) {
                assert.ok(parseFloat(item.balance_due) > 0);
            }
        });

        test('Customer can filter invoices by PAID status', async () => {
            const res = await apiRequest('/api/v1/customer/invoices?status=PAID', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const items = res.data.data.items || res.data.data;
            assert.ok(items.length >= 1);
            for (const item of items) {
                assert.equal(item.status, 'PAID');
                assert.equal(parseFloat(item.balance_due), 0);
            }
        });
    });

    describe('2. Invoice Details Retrieval & Security Scoping', () => {
        test('Customer can view details of their own invoice with line items & payment history', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoicePartiallyPaid.id}`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const invoice = res.data.data;
            assert.equal(invoice.id, invoicePartiallyPaid.id);
            assert.equal(invoice.customer_id, customer1.id);
            assert.equal(parseFloat(invoice.balance_due), 2000.0);
            assert.ok(Array.isArray(invoice.items));
            assert.ok(invoice.items.length > 0);
            assert.ok(Array.isArray(invoice.payments));
            assert.equal(invoice.payments.length, 1);
            assert.equal(invoice.payments[0].payment_method, 'CASH');
        });

        test('Customer cannot view invoice of another customer (returns 404)', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoiceCustomer1b.id}`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 404, 'Must return 404 for invoice of another customer in same org');
        });

        test('Customer cannot view invoice from another organization (returns 404)', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoiceOrg2.id}`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 404, 'Must return 404 for invoice of another organization');
        });
    });

    describe('3. Payment Order Initiation', () => {
        test('Customer can initiate Razorpay payment for unpaid invoice', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            const orderData = res.data.data;
            assert.ok(orderData.orderId);
            assert.ok(orderData.amount > 0);
            assert.equal(orderData.currency, 'INR');
            assert.equal(orderData.keyId, razorpayService.keyId);
            assert.equal(orderData.invoiceNumber, invoiceUnpaid.invoice_number);
        });

        test('Customer cannot initiate payment for fully paid invoice (returns 400)', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoicePaid.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 400);
            assert.equal(res.data.success, false);
            assert.match(res.data.message, /already fully paid|status is PAID/i);
        });

        test('Customer cannot initiate payment for another customer invoice (returns 404)', async () => {
            const res = await apiRequest(`/api/v1/customer/invoices/${invoiceCustomer1b.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 404);
        });
    });

    describe('4. Payment Verification & Double-Payment Protection', () => {
        test('Customer can verify client payment with valid HMAC signature and transition invoice to PAID', async () => {
            const initRes = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            assert.equal(initRes.status, 200);
            const orderData = initRes.data.data;
            const paymentId = `pay_rzp_test_${Date.now().toString(36)}`;
            const validSignature = razorpayService.generatePaymentSignature(orderData.orderId, paymentId);

            const verifyRes = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}/verify-payment`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
                body: {
                    razorpayOrderId: orderData.orderId,
                    razorpayPaymentId: paymentId,
                    razorpaySignature: validSignature,
                },
            });

            assert.equal(verifyRes.status, 200);
            assert.ok(verifyRes.data.success);
            const captured = verifyRes.data.data;
            assert.equal(captured.status, 'CAPTURED');
            assert.equal(captured.paymentMethod, 'RAZORPAY');
            assert.ok(captured.receiptNumber);

            const checkRes = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            assert.equal(checkRes.status, 200);
            assert.equal(checkRes.data.data.status, 'PAID');
            assert.equal(parseFloat(checkRes.data.data.balance_due), 0);
        });

        test('Payment verification with forged/invalid signature fails (returns 400)', async () => {
            const freshInvoice = await invoiceService.createInvoice({
                organizationId: org1.id,
                customerId: customer1.id,
                items: [{ itemType: 'SERVICE', description: 'Testing Bad Signature', quantity: 1, unitPrice: 500 }],
                taxRate: 18,
            });
            await query(`UPDATE invoices SET status = 'PENDING_PAYMENT', finalized_at = NOW() WHERE id = $1`, [freshInvoice.id]);

            const initRes = await apiRequest(`/api/v1/customer/invoices/${freshInvoice.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            const orderData = initRes.data.data;

            const badRes = await apiRequest(`/api/v1/customer/invoices/${freshInvoice.id}/verify-payment`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
                body: {
                    razorpayOrderId: orderData.orderId,
                    razorpayPaymentId: 'pay_fraud_123',
                    razorpaySignature: 'invalid_forged_signature_0000000000000000000000000000000000000000000000000000000000000000',
                },
            });

            assert.equal(badRes.status, 400);
            assert.equal(badRes.data.success, false);
            assert.match(badRes.data.message, /signature/i);
        });

        test('Re-submitting the same captured payment is idempotent and prevents double deduction', async () => {
            const preCheck = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            assert.equal(parseFloat(preCheck.data.data.balance_due), 0);

            const payCountPre = await query(
                `SELECT COUNT(*) as count FROM payments WHERE invoice_id = $1 AND status = 'CAPTURED'`,
                [invoiceUnpaid.id]
            );
            const countBefore = parseInt(payCountPre.rows[0].count, 10);

            const rePayRes = await apiRequest(`/api/v1/customer/invoices/${invoiceUnpaid.id}/pay`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            assert.equal(rePayRes.status, 400);

            const payCountPost = await query(
                `SELECT COUNT(*) as count FROM payments WHERE invoice_id = $1 AND status = 'CAPTURED'`,
                [invoiceUnpaid.id]
            );
            const countAfter = parseInt(payCountPost.rows[0].count, 10);
            assert.equal(countBefore, countAfter, 'Must not duplicate payment records');
        });
    });

    describe('5. Payment History & Official Digital Receipts', () => {
        test('Customer can list their captured payment history', async () => {
            const res = await apiRequest('/api/v1/customer/payments', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 200);
            assert.ok(res.data.success);
            const payments = res.data.data.items || res.data.data;
            assert.ok(Array.isArray(payments));
            assert.ok(payments.length >= 2, 'Should include paid and verified payments');

            for (const p of payments) {
                assert.equal(p.status, 'CAPTURED');
                assert.ok(p.receipt_number);
                assert.ok(p.amount > 0);
            }
        });

        test('Customer can retrieve their official payment receipt', async () => {
            const listRes = await apiRequest('/api/v1/customer/payments', {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });
            const payments = listRes.data.data.items || listRes.data.data;
            const targetPayment = payments[0];

            const receiptRes = await apiRequest(`/api/v1/customer/payments/${targetPayment.id}/receipt`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(receiptRes.status, 200);
            const receipt = receiptRes.data.data;
            assert.equal(receipt.paymentId, targetPayment.id);
            assert.equal(receipt.customerName, customer1.name);
            assert.ok(receipt.receiptNumber);
            assert.equal(parseFloat(receipt.amount), parseFloat(targetPayment.amount));
        });

        test('Customer cannot retrieve receipt for another customer payment (returns 404)', async () => {
            const p1bRes = await query(
                `INSERT INTO payments (
                    organization_id, invoice_id, customer_id, payment_method, amount, currency, status, receipt_number, captured_at
                ) VALUES ($1, $2, $3, 'CASH', 500.00, 'INR', 'CAPTURED', $4, NOW()) RETURNING id`,
                [org1.id, invoiceCustomer1b.id, customer1b.id, `REC-1B-${ts}`]
            );
            const cust1bPaymentId = p1bRes.rows[0].id;

            const res = await apiRequest(`/api/customer/payments/${cust1bPaymentId}/receipt`, {
                headers: { Authorization: `Bearer ${customer1Token}` },
            });

            assert.equal(res.status, 404, 'Must return 404 when requesting receipt of another customer');
        });
    });
});