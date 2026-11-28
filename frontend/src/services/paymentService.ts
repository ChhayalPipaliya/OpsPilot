import apiClient from './api';

export interface VerifyPaymentData {
    invoiceId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
}

export interface CashPaymentData {
    invoiceId: string;
    amount: number;
    notes?: string;
}

export const paymentService = {
    createRazorpayOrder: async (invoiceId: string) => {
        const res = await apiClient.post('/payments/razorpay/order', { invoiceId });
        return res;
    },

    verifyClientPayment: async ({ invoiceId, razorpayOrderId, razorpayPaymentId, razorpaySignature }: VerifyPaymentData) => {
        const res = await apiClient.post('/payments/razorpay/verify', {
            invoiceId,
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
        });
        return res;
    },

    recordCashPayment: async ({ invoiceId, amount, notes }: CashPaymentData) => {
        const res = await apiClient.post('/payments/cash', {
            invoiceId,
            amount,
            notes,
        });
        return res;
    },

    getReceipt: async (paymentId: string) => {
        const res = await apiClient.get(`/payments/${paymentId}/receipt`);
        return res;
    },

    getReconciliationSummary: async (params: Record<string, any> = {}) => {
        const res = await apiClient.get('/payments/reconciliation/summary', { params });
        return res;
    },
};

export default paymentService;
