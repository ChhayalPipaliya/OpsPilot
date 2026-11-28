const { query } = require('../config/db');

class ReconciliationService {
    async getReconciliationSummary({ organizationId, startDate = null, endDate = null }) {
        const params = [organizationId];
        let dateFilterInv = '';
        let dateFilterPay = '';

        if (startDate && endDate) {
            params.push(startDate, endDate);
            dateFilterInv = ` AND i.created_at::date BETWEEN $2 AND $3`;
            dateFilterPay = ` AND p.captured_at::date BETWEEN $2 AND $3`;
        }

        const invStatsRes = await query(
            `SELECT 
                COUNT(*) as total_invoices,
                COALESCE(SUM(total_amount), 0) as total_invoiced,
                COALESCE(SUM(balance_due), 0) as total_outstanding,
                COUNT(*) FILTER (WHERE status = 'PAID') as paid_invoices_count,
                COUNT(*) FILTER (WHERE status = 'PENDING_PAYMENT') as pending_invoices_count,
                COUNT(*) FILTER (WHERE status = 'DRAFT') as draft_invoices_count
            FROM invoices i
            WHERE i.organization_id = $1 AND i.status != 'VOID' ${dateFilterInv}`,
            params
        );

        const payStatsRes = await query(
            `SELECT 
                COUNT(*) as total_transactions,
                COALESCE(SUM(amount), 0) as total_collected,
                COALESCE(SUM(amount) FILTER (WHERE payment_method = 'RAZORPAY'), 0) as online_collected,
                COALESCE(SUM(amount) FILTER (WHERE payment_method = 'CASH'), 0) as cash_collected,
                COUNT(*) FILTER (WHERE status = 'CAPTURED') as captured_count,
                COUNT(*) FILTER (WHERE status = 'FAILED') as failed_count
            FROM payments p
            WHERE p.organization_id = $1 AND p.status = 'CAPTURED' ${dateFilterPay}`,
            params
        );

        const inv = invStatsRes.rows[0];
        const pay = payStatsRes.rows[0];
        const onlineCollected = parseFloat(pay.online_collected) || 0;
        const cashCollected = parseFloat(pay.cash_collected) || 0;
        const totalCollected = onlineCollected + cashCollected;
        const totalInvoiced = parseFloat(inv.total_invoiced) || 0;
        const totalOutstanding = parseFloat(inv.total_outstanding) || 0;
        const estimatedGatewayFees = Math.round(onlineCollected * 0.0236 * 100) / 100;
        const netSettledOnline = Math.round((onlineCollected - estimatedGatewayFees) * 100) / 100;

        const recentPaymentsRes = await query(
            `SELECT p.id, p.receipt_number, p.payment_method, p.amount, p.captured_at, p.status,
                p.gateway_payment_id, i.invoice_number, c.name as customer_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.id
            JOIN customers c ON i.customer_id = c.id
            WHERE p.organization_id = $1 AND p.status = 'CAPTURED'
            ORDER BY p.captured_at DESC
            LIMIT 10`,
            [organizationId]
        );

        return {
            metrics: {
                totalInvoiced,
                totalCollected,
                onlineCollected,
                cashCollected,
                totalOutstanding,
                estimatedGatewayFees,
                netSettledOnline,
                totalInvoicesCount: parseInt(inv.total_invoices, 10) || 0,
                paidInvoicesCount: parseInt(inv.paid_invoices_count, 10) || 0,
                pendingInvoicesCount: parseInt(inv.pending_invoices_count, 10) || 0,
                draftInvoicesCount: parseInt(inv.draft_invoices_count, 10) || 0,
                totalTransactions: parseInt(pay.total_transactions, 10) || 0,
            },
            settlementLedger: {
                currency: 'INR',
                onlineSettlementStatus: 'SETTLED_TO_BANK',
                reconciliationStatus: totalOutstanding >= 0 ? 'BALANCED' : 'DISCREPANCY',
            },
            recentSettledPayments: recentPaymentsRes.rows,
        };
    }
}

module.exports = new ReconciliationService();