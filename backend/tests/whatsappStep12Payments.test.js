const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const queueService = require('../src/jobs/queueService');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappBotService = require('../src/services/whatsappBotService');
const aiToolRegistry = require('../src/services/aiToolRegistry');
const paymentService = require('../src/services/paymentService');

function signRazorpay(rawBody, secret) {
    return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

describe('STEP 12 — WHATSAPP QUOTATION, INVOICE & RAZORPAY PAYMENT INTEGRATION', () => {
    let orgId;
    let account;
    let customerId;
    let otherCustomerId;
    let quotationId;
    let invoiceId;
    let convId;
    let prevDemoMode;
    const webhookSecret = 'rzp_wh_step12_secret_123456';

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        const orgRes = await query(`SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1`);
        orgId = orgRes.rows[0].id;

        await query('DELETE FROM payments WHERE organization_id = $1 AND notes LIKE $2', [orgId, '%Step12%']);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, status
             ) VALUES ($1, 'waba_s12', 'pn_s12', $2, 'CONNECTED') RETURNING *`,
            [orgId, encryptGatewaySecret('s12_tok')]
        );
        account = accRes.rows[0];

        const c1 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'Step12 Customer', '+919812345670', 'residential') RETURNING id`,
            [orgId]
        );
        customerId = c1.rows[0].id;

        const c2 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'Step12 Other Customer', '+919812345671', 'residential') RETURNING id`,
            [orgId]
        );
        otherCustomerId = c2.rows[0].id;

        const qRes = await query(
            `INSERT INTO quotations (
                organization_id, customer_id, quotation_number, title, subtotal, tax_amount, total_amount, status
             ) VALUES ($1, $2, 'QUO-STEP12-001', 'AC Maintenance Quote', 1000, 180, 1180, 'SENT') RETURNING id`,
            [orgId, customerId]
        );
        quotationId = qRes.rows[0].id;

        const invRes = await query(
            `INSERT INTO invoices (
                organization_id, customer_id, invoice_number, subtotal, tax_amount, total_amount, balance_due, status
             ) VALUES ($1, $2, 'INV-STEP12-001', 1000, 180, 1180, 1180, 'PENDING_PAYMENT') RETURNING id`,
            [orgId, customerId]
        );
        invoiceId = invRes.rows[0].id;

        // Ensure an active payment gateway exists for orgId
        const gwCheck = await query(
            `SELECT id FROM organization_payment_gateways WHERE organization_id = $1 LIMIT 1`,
            [orgId]
        );
        if (gwCheck.rows.length === 0) {
            await query(
                `INSERT INTO organization_payment_gateways (
                    organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status, verified_at
                 ) VALUES ($1, 'RAZORPAY', 'rzp_test_step12_key', $2, $3, true, 'VERIFIED', NOW())`,
                [
                    orgId,
                    encryptGatewaySecret('rzp_test_step12_secret'),
                    encryptGatewaySecret(webhookSecret),
                ]
            );
        } else {
            await query(
                `UPDATE organization_payment_gateways
                 SET encrypted_webhook_secret = $1, is_active = true, verification_status = 'VERIFIED', verified_at = COALESCE(verified_at, NOW())
                 WHERE id = $2`,
                [encryptGatewaySecret(webhookSecret), gwCheck.rows[0].id]
            );
        }

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, state
             ) VALUES ($1, $2, $3, '919812345670', 'INITIAL') RETURNING *`,
            [orgId, account.id, customerId]
        );
        convId = convRes.rows[0].id;
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await queueService.drain();
        await query('DELETE FROM payments WHERE invoice_id = $1', [invoiceId]);
        await query('DELETE FROM invoices WHERE id = $1', [invoiceId]);
        await query('DELETE FROM quotations WHERE id = $1', [quotationId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM customers WHERE id = ANY($1::uuid[])', [[customerId, otherCustomerId]]);
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('Quotation retrieval returns expiring link and WhatsApp approval updates quotation status', async () => {
        const convRes = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);
        const conv = convRes.rows[0];

        const qMsg = await whatsappBotService.handleInboundMessage({
            account,
            conversation: conv,
            text: 'Show my quotation',
            customerPhone: '919812345670',
        });
        assert.match(qMsg.body, /QUO-STEP12-001/);
        assert.match(qMsg.body, /\?token=/);

        const approveMsg = await whatsappBotService.handleInboundMessage({
            account,
            conversation: conv,
            text: 'Approve QUO-STEP12-001',
            customerPhone: '919812345670',
        });
        assert.match(approveMsg.body, /approved/i);

        const qAfter = await query(`SELECT status FROM quotations WHERE id = $1`, [quotationId]);
        assert.strictEqual(qAfter.rows[0].status, 'ACCEPTED');
    });

    test('Invoice retrieval returns expiring link and payment link ignores customer-provided amount', async () => {
        const convRes = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);
        const invMsg = await whatsappBotService.handleInboundMessage({
            account,
            conversation: convRes.rows[0],
            text: 'Show my invoices',
            customerPhone: '919812345670',
        });
        assert.match(invMsg.body, /INV-STEP12-001/);
        assert.match(invMsg.body, /\?token=/);

        // Even if args tries to pass amount: 1, balanceDue comes from DB (1180)
        const linkRes = await aiToolRegistry.executeTool({
            toolName: 'create_payment_link',
            organizationId: orgId,
            customerId,
            args: { invoiceId, amount: 1 },
        });
        assert.strictEqual(linkRes.balanceDue, 1180);
        assert.match(linkRes.paymentUrl, /\?token=/);

        // Other customer cannot generate link for customerId's invoice
        await assert.rejects(
            () => aiToolRegistry.executeTool({
                toolName: 'create_payment_link',
                organizationId: orgId,
                customerId: otherCustomerId,
                args: { invoiceId },
            }),
            (err) => err.statusCode === 404
        );
    });

    test('Razorpay webhook handles pending, failed, expired, successful, duplicate, and invalid signature events', async () => {
        // Insert a pending CREATED payment
        const orderId = `order_step12_${Date.now()}`;
        await query(
            `INSERT INTO payments (
                organization_id, invoice_id, customer_id, payment_method, gateway_order_id, amount, currency, status, notes
             ) VALUES ($1, $2, $3, 'RAZORPAY', $4, 1180, 'INR', 'CREATED', 'Step12 pending payment')`,
            [orgId, invoiceId, customerId, orderId]
        );

        // 1. Invalid signature -> 400
        const badPayload = { payment: { entity: { id: 'pay_s12_1', order_id: orderId, amount: 118000 } } };
        await assert.rejects(
            () => paymentService.handleWebhook({
                rawBody: JSON.stringify(badPayload),
                signature: 'invalid_sig',
                event: 'payment.captured',
                payload: badPayload,
            }),
            (err) => err.statusCode === 400
        );

        // 2. Failed payment webhook -> safely ignored without marking invoice PAID
        const failPayload = { payment: { entity: { id: 'pay_s12_fail', order_id: orderId, error_description: 'Insufficient funds' } } };
        const failRaw = JSON.stringify(failPayload);
        const failRes = await paymentService.handleWebhook({
            rawBody: failRaw,
            signature: signRazorpay(failRaw, webhookSecret),
            event: 'payment.failed',
            payload: failPayload,
        });
        assert.strictEqual(failRes.ignored, true);

        // 3. Expired payment link webhook -> safely ignored without marking invoice PAID
        const expPayload = { payment: { entity: { id: 'pay_s12_exp', order_id: orderId } } };
        const expRaw = JSON.stringify(expPayload);
        const expRes = await paymentService.handleWebhook({
            rawBody: expRaw,
            signature: signRazorpay(expRaw, webhookSecret),
            event: 'payment_link.expired',
            payload: expPayload,
        });
        assert.strictEqual(expRes.ignored, true);

        const invStillPending = await query(`SELECT status FROM invoices WHERE id = $1`, [invoiceId]);
        assert.strictEqual(invStillPending.rows[0].status, 'PENDING_PAYMENT');

        // 4. Successful payment.captured -> CAPTURED & invoice PAID
        const capPayload = { payment: { entity: { id: 'pay_s12_ok', order_id: orderId, amount: 118000 } } };
        const capRaw = JSON.stringify(capPayload);
        const capRes = await paymentService.handleWebhook({
            rawBody: capRaw,
            signature: signRazorpay(capRaw, webhookSecret),
            event: 'payment.captured',
            payload: capPayload,
        });
        assert.strictEqual(capRes.success, true);

        const invAfter = await query(`SELECT status, balance_due FROM invoices WHERE id = $1`, [invoiceId]);
        assert.strictEqual(invAfter.rows[0].status, 'PAID');
        assert.strictEqual(Number(invAfter.rows[0].balance_due), 0);

        // 5. Duplicate payment.captured replay -> idempotent: true
        const dupRes = await paymentService.handleWebhook({
            rawBody: capRaw,
            signature: signRazorpay(capRaw, webhookSecret),
            event: 'payment.captured',
            payload: capPayload,
        });
        assert.strictEqual(dupRes.idempotent, true);
    });
});
