const { query, getClient } = require('../config/db');
const razorpayService = require('./razorpayService');
const receiptService = require('./receiptService');
const jobActivityService = require('./jobActivityService');
const eventBus = require('./eventBus');
const organizationGatewayService = require('./organizationGatewayService');

class PaymentService {
    async initiateRazorpayOrder({ organizationId, invoiceId, customerId = null, userId = null }) {
        const params = [invoiceId, organizationId];
        let customerClause = '';
        if (customerId) {
            params.push(customerId);
            customerClause = ` AND i.customer_id = $${params.length}`;
        }

        const invRes = await query(
            `SELECT i.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone
            FROM invoices i
            JOIN customers c ON i.customer_id = c.id
            WHERE i.id = $1 AND i.organization_id = $2${customerClause}`,
            params
        );

        if (invRes.rows.length === 0) {
            const error = new Error('Invoice not found');
            error.statusCode = 404;
            throw error;
        }

        const invoice = invRes.rows[0];
        if (['PAID', 'VOID', 'REFUNDED'].includes(invoice.status)) {
            const error = new Error(`Invoice cannot be paid because status is ${invoice.status}`);
            error.statusCode = 400;
            throw error;
        }

        const balanceDue = parseFloat(invoice.balance_due);
        if (balanceDue <= 0) {
            const error = new Error('Invoice is already fully paid. Balance due is 0');
            error.statusCode = 400;
            throw error;
        }

        const capturedCheck = await query(
            `SELECT id FROM payments WHERE invoice_id = $1 AND organization_id = $2 AND status = 'CAPTURED' LIMIT 1`,
            [invoice.id, organizationId]
        );
        if (capturedCheck.rows.length > 0) {
            const error = new Error('Invoice already has captured payments. Only one-time full payment is permitted.');
            error.statusCode = 400;
            throw error;
        }

        const gateway = await organizationGatewayService.getActiveGateway(organizationId);
        if (!gateway) {
            const error = new Error('This organization does not have an active, verified payment gateway configured. Online payments are unavailable.');
            error.statusCode = 400;
            error.code = 'GATEWAY_NOT_CONFIGURED';
            throw error;
        }

        const { keyId, keySecret } = gateway.getDecryptedCredentials();

        await query(
            `UPDATE payments SET status = 'FAILED', notes = 'Superseded by new payment initiation', updated_at = NOW()
            WHERE invoice_id = $1 AND organization_id = $2 AND status = 'CREATED'`,
            [invoice.id, organizationId]
        );

        const amountPaise = Math.round(balanceDue * 100);
        const razorpayOrder = await razorpayService.createOrder({
            amountPaise,
            currency: invoice.currency || 'INR',
            receipt: invoice.invoice_number,
            notes: {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoice_number,
                jobId: invoice.job_id,
                organizationId,
            },
            credentials: { keyId, keySecret },
        });

        const payRes = await query(
            `INSERT INTO payments (
                organization_id, invoice_id, job_id, customer_id, payment_method,
                gateway_order_id, amount, currency, status, notes
            ) VALUES ($1, $2, $3, $4, 'RAZORPAY', $5, $6, $7, 'CREATED', $8)
            RETURNING *`,
            [organizationId, invoice.id, invoice.job_id, invoice.customer_id, razorpayOrder.id, balanceDue, invoice.currency || 'INR', `Razorpay order created: ${razorpayOrder.id}`]
        );

        const paymentRecord = payRes.rows[0];
        const isMock = razorpayService.isMockMode({ keyId, keySecret });
        let mockData = null;
        if (isMock) {
            const mockPaymentId = `pay_mock_${Date.now().toString(36)}`;
            mockData = {
                mockPaymentId,
                mockSignature: razorpayService.generatePaymentSignature(razorpayOrder.id, mockPaymentId, keySecret),
            };
        }

        return {
            paymentId: paymentRecord.id,
            orderId: razorpayOrder.isDirect ? null : razorpayOrder.id,
            internalOrderId: razorpayOrder.id,
            amount: balanceDue,
            amountPaise,
            currency: invoice.currency || 'INR',
            keyId: gateway.key_id,
            isMock,
            mockData,
            invoiceNumber: invoice.invoice_number,
            customer: {
                name: invoice.customer_name,
                email: invoice.customer_email,
                phone: invoice.customer_phone,
            },
        };
    }

    async verifyClientPayment({
        organizationId,
        invoiceId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        customerId = null,
        userId = null,
    }) {
        if (invoiceId && customerId) {
            const invCheck = await query(
                `SELECT id FROM invoices WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
                [invoiceId, organizationId, customerId]
            );
            if (invCheck.rows.length === 0) {
                const error = new Error('Invoice not found');
                error.statusCode = 404;
                throw error;
            }
        }

        const gateway = await organizationGatewayService.getActiveGateway(organizationId);
        if (!gateway) {
            const error = new Error('This organization does not have an active, verified payment gateway configured.');
            error.statusCode = 400;
            throw error;
        }

        const { keySecret } = gateway.getDecryptedCredentials();

        const isValid = razorpayService.verifyPaymentSignature({
            orderId: razorpayOrderId,
            paymentId: razorpayPaymentId,
            signature: razorpaySignature,
            secret: keySecret,
        });

        if (!isValid) {
            const error = new Error('Invalid payment signature verification');
            error.statusCode = 400;
            throw error;
        }

        return await this.capturePaymentRecord({
            organizationId,
            gatewayOrderId: razorpayOrderId,
            gatewayPaymentId: razorpayPaymentId,
            gatewaySignature: razorpaySignature,
            paymentMethod: 'RAZORPAY',
            actorUserId: userId,
            customerId,
        });
    }

    async handleWebhook({ rawBody, signature, event, payload }) {
        if (event !== 'payment.captured' && event !== 'order.paid') {
            return { received: true, ignored: true, reason: `Ignored unhandled event: ${event}` };
        }

        const paymentEntity = payload?.payment?.entity || payload?.order?.entity;
        if (!paymentEntity) {
            return { received: true, ignored: true, reason: 'No payment entity in payload' };
        }

        const gatewayOrderId = paymentEntity.order_id || payload?.order?.entity?.id;
        const gatewayPaymentId = paymentEntity.id;

        if (!gatewayOrderId && !gatewayPaymentId) {
            return { received: true, ignored: true, reason: 'Missing order_id or payment_id' };
        }

        let paymentByPaymentId = null;
        if (gatewayPaymentId) {
            const pRes = await query(
                `SELECT * FROM payments WHERE gateway_payment_id = $1 LIMIT 1`,
                [gatewayPaymentId]
            );
            if (pRes.rows.length > 0) {
                paymentByPaymentId = pRes.rows[0];
            }
        }

        let paymentByOrderId = null;
        if (gatewayOrderId) {
            const pRes = await query(
                `SELECT * FROM payments WHERE gateway_order_id = $1 ORDER BY created_at DESC LIMIT 1`,
                [gatewayOrderId]
            );
            if (pRes.rows.length > 0) {
                paymentByOrderId = pRes.rows[0];
            }
        }

        if (paymentByPaymentId && paymentByOrderId && paymentByPaymentId.id !== paymentByOrderId.id) {
            const error = new Error('Mismatched payment identifiers: payment_id and order_id resolve to different payment records');
            error.statusCode = 400;
            throw error;
        }

        if (paymentByPaymentId && gatewayOrderId && paymentByPaymentId.gateway_order_id && paymentByPaymentId.gateway_order_id !== gatewayOrderId) {
            const error = new Error('Mismatched payment identifiers: order_id does not match payment record');
            error.statusCode = 400;
            throw error;
        }

        const paymentRecord = paymentByPaymentId || paymentByOrderId;

        if (!paymentRecord) {
            return { received: true, ignored: true, reason: 'Order ID or Payment ID not found in system' };
        }

        if (paymentRecord.status === 'CAPTURED') {
            return {
                success: true,
                idempotent: true,
                message: 'Payment already processed and captured',
                paymentId: paymentRecord.id,
            };
        }

        const targetOrgId = paymentRecord.organization_id;
        const gateway = await organizationGatewayService.getActiveGateway(targetOrgId);
        if (!gateway) {
            const error = new Error('Payment gateway for this organization is not active or verified');
            error.statusCode = 400;
            throw error;
        }

        const { webhookSecret } = gateway.getDecryptedCredentials();
        if (!webhookSecret || typeof webhookSecret !== 'string' || !webhookSecret.trim()) {
            const error = new Error('Dedicated webhook secret is not configured for this organization');
            error.statusCode = 400;
            throw error;
        }

        const isValid = razorpayService.verifyWebhookSignature(rawBody, signature, webhookSecret.trim());
        if (!isValid) {
            const error = new Error('Webhook signature verification failed');
            error.statusCode = 400;
            throw error;
        }

        if (event === 'payment.captured' && paymentEntity.amount !== undefined) {
            const orderAmountPaise = Math.round(parseFloat(paymentRecord.amount) * 100);
            if (Number(paymentEntity.amount) !== orderAmountPaise) {
                return { received: true, ignored: true, reason: 'Captured amount differs from order amount' };
            }
        }

        const result = await this.capturePaymentRecord({
            organizationId: targetOrgId,
            gatewayOrderId,
            gatewayPaymentId,
            gatewaySignature: signature,
            paymentMethod: 'RAZORPAY',
            notes: 'Captured via verified provider webhook',
        });

        return {
            success: true,
            message: 'Webhook processed successfully',
            paymentId: result.payment.id,
            status: result.payment.status,
            invoiceStatus: result.invoice.status,
        };
    }

    async recordCashPayment({
        organizationId,
        invoiceId,
        amount,
        technicianId = null,
        userRole = null,
        notes = null,
        userId = null,
    }) {
        const invRes = await query(
            `SELECT * FROM invoices WHERE id = $1 AND organization_id = $2`,
            [invoiceId, organizationId]
        );

        if (invRes.rows.length === 0) {
            const error = new Error('Invoice not found');
            error.statusCode = 404;
            throw error;
        }

        const invoice = invRes.rows[0];
        if (['PAID', 'VOID', 'REFUNDED'].includes(invoice.status)) {
            const error = new Error(`Invoice cannot be paid because status is ${invoice.status}`);
            error.statusCode = 400;
            throw error;
        }

        const paymentAmount = parseFloat(amount);
        if (isNaN(paymentAmount) || paymentAmount <= 0) {
            const error = new Error('Invalid payment amount');
            error.statusCode = 400;
            throw error;
        }

        const balanceDue = parseFloat(invoice.balance_due);
        if (paymentAmount > balanceDue) {
            const error = new Error(`Payment amount (${paymentAmount}) cannot exceed invoice balance due (${balanceDue})`);
            error.statusCode = 400;
            throw error;
        }

        if (userRole === 'TECHNICIAN' && invoice.job_id) {
            const jobRes = await query(
                `SELECT technician_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                [invoice.job_id, organizationId]
            );
            if (jobRes.rows.length === 0 || jobRes.rows[0].technician_id !== technicianId) {
                const error = new Error('Access denied. You can only collect payments for jobs assigned to you.');
                error.statusCode = 403;
                throw error;
            }
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const receiptNumber = await receiptService.generateReceiptNumber(client, organizationId);
            const cashVoucherId = `CASH-${Date.now().toString().slice(-8)}`;
            const payRes = await client.query(
                `INSERT INTO payments (
                    organization_id, invoice_id, job_id, customer_id, payment_method,
                    gateway_payment_id, amount, currency, status, receipt_number,
                    captured_at, collected_by_technician_id, notes
                ) VALUES ($1, $2, $3, $4, 'CASH', $5, $6, $7, 'CAPTURED', $8, NOW(), $9, $10)
                RETURNING *`,
                [organizationId, invoice.id, invoice.job_id, invoice.customer_id, cashVoucherId, paymentAmount, invoice.currency || 'INR', receiptNumber, technicianId, notes || 'Cash payment collected on-site']
            );

            const payment = payRes.rows[0];
            const newBalanceDue = Math.max(0, Math.round((parseFloat(invoice.balance_due) - paymentAmount) * 100) / 100);
            const newStatus = newBalanceDue <= 0 ? 'PAID' : 'PARTIALLY_PAID';
            const paidAt = newBalanceDue <= 0 ? new Date() : null;
            const invUpdateRes = await client.query(
                `UPDATE invoices SET
                    balance_due = $1,
                    status = $2,
                    paid_at = COALESCE(paid_at, $3),
                    updated_at = NOW()
                WHERE id = $4 AND organization_id = $5
                RETURNING *`,
                [newBalanceDue, newStatus, paidAt, invoice.id, organizationId]
            );

            await client.query('COMMIT');
            if (invoice.job_id) {
                await jobActivityService.logActivity({
                    organizationId,
                    jobId: invoice.job_id,
                    actorUserId: userId,
                    eventType: 'PAYMENT_CAPTURED',
                    metadata: {
                        paymentId: payment.id,
                        receiptNumber,
                        amount: paymentAmount,
                        paymentMethod: 'CASH',
                        isFullyPaid: newBalanceDue <= 0,
                    },
                });
            }

            eventBus.emitEvent('PAYMENT_CAPTURED', {
                organizationId,
                entityType: 'PAYMENT',
                entityId: payment.id,
                customerId: invoice.customer_id,
                invoiceId: invoice.id,
                metadata: {
                    receiptNumber: payment.receipt_number,
                    amount: paymentAmount,
                    invoiceNumber: invoice.invoice_number,
                },
                context: {
                    payment: {
                        receipt_number: payment.receipt_number,
                        amount: `₹${paymentAmount.toFixed(2)}`,
                    },
                    invoice: {
                        number: invoice.invoice_number,
                        amount_due: `₹${newBalanceDue.toFixed(2)}`,
                    },
                },
            });

            return {
                payment,
                invoice: invUpdateRes.rows[0],
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async capturePaymentRecord({
        organizationId,
        gatewayOrderId,
        gatewayPaymentId,
        gatewaySignature,
        paymentMethod = 'RAZORPAY',
        actorUserId = null,
        notes = null,
        customerId = null,
    }) {
        const client = await getClient();
        try {
            await client.query('BEGIN');
            const payRes = await client.query(
                `SELECT * FROM payments 
                WHERE organization_id = $1 AND (gateway_order_id = $2 OR gateway_payment_id = $3)
                FOR UPDATE`,
                [organizationId, gatewayOrderId, gatewayPaymentId]
            );

            if (payRes.rows.length === 0) {
                const error = new Error('Payment record not found for order');
                error.statusCode = 404;
                throw error;
            }

            const payment = payRes.rows[0];
            if (customerId && payment.customer_id && payment.customer_id !== customerId) {
                await client.query('ROLLBACK');
                const error = new Error('Payment not found or does not belong to this customer');
                error.statusCode = 404;
                throw error;
            }
            if (payment.status === 'CAPTURED') {
                await client.query('COMMIT');
                const invRes = await query(
                    `SELECT * FROM invoices WHERE id = $1 AND organization_id = $2`,
                    [payment.invoice_id, organizationId]
                );
                return { payment, invoice: invRes.rows[0] };
            }

            const invRes = await client.query(
                `SELECT * FROM invoices WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [payment.invoice_id, organizationId]
            );

            if (invRes.rows.length === 0) {
                await client.query('ROLLBACK');
                const error = new Error('Associated invoice not found');
                error.statusCode = 404;
                throw error;
            }

            const invoice = invRes.rows[0];

            if (invoice.status === 'PAID' || parseFloat(invoice.balance_due) <= 0) {
                await client.query(
                    `UPDATE payments SET status = 'FAILED', notes = 'Invoice already fully paid. Duplicate payment rejected.', updated_at = NOW()
                    WHERE id = $1`,
                    [payment.id]
                );
                await client.query('COMMIT');
                const error = new Error('Invoice is already fully paid. Duplicate or additional payment is not permitted.');
                error.statusCode = 400;
                throw error;
            }

            const paymentAmount = parseFloat(payment.amount);
            const currentBalance = parseFloat(invoice.balance_due);
            if (paymentAmount > currentBalance) {
                await client.query(
                    `UPDATE payments SET status = 'FAILED', notes = 'Payment amount exceeds balance due', updated_at = NOW()
                    WHERE id = $1`,
                    [payment.id]
                );
                await client.query('COMMIT');
                const error = new Error(`Payment amount (${paymentAmount}) exceeds invoice balance due (${currentBalance}).`);
                error.statusCode = 400;
                throw error;
            }

            const receiptNumber = await receiptService.generateReceiptNumber(client, organizationId);
            const updatedPayRes = await client.query(
                `UPDATE payments SET
                    status = 'CAPTURED',
                    gateway_payment_id = $1,
                    gateway_signature = $2,
                    receipt_number = $3,
                    captured_at = NOW(),
                    notes = COALESCE($4, notes),
                    updated_at = NOW()
                WHERE id = $5 AND organization_id = $6
                RETURNING *`,
                [gatewayPaymentId, gatewaySignature, receiptNumber, notes, payment.id, organizationId]
            );

            const capturedPayment = updatedPayRes.rows[0];
            const newBalanceDue = Math.max(0, Math.round((currentBalance - paymentAmount) * 100) / 100);
            const newStatus = newBalanceDue <= 0 ? 'PAID' : 'PARTIALLY_PAID';
            const paidAt = newBalanceDue <= 0 ? new Date() : null;

            const invUpdateRes = await client.query(
                `UPDATE invoices SET
                    balance_due = $1,
                    status = $2,
                    paid_at = COALESCE(paid_at, $3),
                    updated_at = NOW()
                WHERE id = $4 AND organization_id = $5
                RETURNING *`,
                [newBalanceDue, newStatus, paidAt, invoice.id, organizationId]
            );

            await client.query('COMMIT');
            if (invoice.job_id) {
                await jobActivityService.logActivity({
                    organizationId,
                    jobId: invoice.job_id,
                    actorUserId: actorUserId,
                    eventType: 'PAYMENT_CAPTURED',
                    metadata: {
                        paymentId: capturedPayment.id,
                        receiptNumber,
                        amount: paymentAmount,
                        gatewayPaymentId,
                        paymentMethod,
                        isFullyPaid: newBalanceDue <= 0,
                    },
                });
            }

            eventBus.emitEvent('PAYMENT_CAPTURED', {
                organizationId,
                entityType: 'PAYMENT',
                entityId: capturedPayment.id,
                customerId: invoice.customer_id,
                invoiceId: invoice.id,
                metadata: {
                    receiptNumber,
                    amount: paymentAmount,
                    invoiceNumber: invoice.invoice_number,
                },
                context: {
                    payment: {
                        receipt_number: receiptNumber,
                        amount: `₹${paymentAmount.toFixed(2)}`,
                    },
                    invoice: {
                        number: invoice.invoice_number,
                        amount_due: `₹${newBalanceDue.toFixed(2)}`,
                    },
                },
            });

            return {
                payment: capturedPayment,
                invoice: invUpdateRes.rows[0],
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }
}

module.exports = new PaymentService();