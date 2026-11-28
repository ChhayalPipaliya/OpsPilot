const { query } = require('../config/db');

class ReceiptService {
    async generateReceiptNumber(client, organizationId) {
        const year = new Date().getFullYear();
        const prefix = `REC-${year}-%`;

        const res = await client.query(
            `SELECT receipt_number FROM payments 
            WHERE organization_id = $1 AND receipt_number LIKE $2
            ORDER BY receipt_number DESC LIMIT 1`,
            [organizationId, prefix]
        );

        let nextSeq = 1;
        if (res.rows.length > 0 && res.rows[0].receipt_number) {
            const parts = res.rows[0].receipt_number.split('-');
            if (parts.length === 3) {
                const parsed = parseInt(parts[2], 10);
                if (!isNaN(parsed)) {
                    nextSeq = parsed + 1;
                }
            }
        }
        return `REC-${year}-${String(nextSeq).padStart(4, '0')}`;
    }

    async getReceiptByPaymentId({ organizationId, paymentId, customerId = null }) {
        const params = [paymentId, organizationId];
        let custClause = '';
        if (customerId) {
            params.push(customerId);
            custClause = ` AND i.customer_id = $${params.length}`;
        }

        const payRes = await query(
            `SELECT p.*, 
                i.invoice_number, i.total_amount as invoice_total, i.balance_due, i.created_at as invoice_date,
                c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.address_line1 as customer_address,
                j.job_number, s.name as service_name,
                o.name as organization_name, o.slug as organization_slug,
                t.name as collected_by_technician_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.id
            JOIN customers c ON i.customer_id = c.id
            JOIN organizations o ON p.organization_id = o.id
            LEFT JOIN jobs j ON p.job_id = j.id
            LEFT JOIN services s ON j.service_id = s.id
            LEFT JOIN technicians t ON p.collected_by_technician_id = t.id
            WHERE p.id = $1 AND p.organization_id = $2${custClause}`,
            params
        );

        if (payRes.rows.length === 0) {
            const error = new Error('Payment or receipt not found');
            error.statusCode = 404;
            throw error;
        }

        const payment = payRes.rows[0];
        const itemsRes = await query(
            `SELECT * FROM invoice_items WHERE invoice_id = $1 AND organization_id = $2 ORDER BY created_at ASC`,
            [payment.invoice_id, organizationId]
        );

        return {
            receiptNumber: payment.receipt_number,
            paymentId: payment.id,
            invoiceId: payment.invoice_id,
            invoiceNumber: payment.invoice_number,
            jobNumber: payment.job_number,
            serviceName: payment.service_name,
            amount: parseFloat(payment.amount),
            currency: payment.currency,
            paymentMethod: payment.payment_method,
            status: payment.status,
            transactionId: payment.gateway_payment_id || `CASH-${payment.id.slice(0, 8).toUpperCase()}`,
            capturedAt: payment.captured_at || payment.created_at,
            collectedBy: payment.collected_by_technician_name || 'System Dispatch',
            customerName: payment.customer_name,
            customer_name: payment.customer_name,
            organization: {
                name: payment.organization_name,
                slug: payment.organization_slug,
            },
            customer: {
                name: payment.customer_name,
                email: payment.customer_email,
                phone: payment.customer_phone,
                address: payment.customer_address,
            },
            lineItems: itemsRes.rows.map((item) => ({
                description: item.description,
                itemType: item.item_type,
                quantity: parseFloat(item.quantity),
                unitPrice: parseFloat(item.unit_price),
                totalPrice: parseFloat(item.total_price),
            })),
            financials: {
                invoiceTotal: parseFloat(payment.invoice_total),
                amountPaid: parseFloat(payment.amount),
                remainingBalance: parseFloat(payment.balance_due),
                isFullyPaid: parseFloat(payment.balance_due) <= 0,
            },
            verifiedAt: new Date().toISOString(),
        };
    }
}

module.exports = new ReceiptService();