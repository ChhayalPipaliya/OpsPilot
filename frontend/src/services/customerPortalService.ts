import apiClient from './api';

export const customerPortalService = {
    async getProfile() {
        const response: any = await apiClient.get('/customer/me');
        return response?.data?.customer || response?.customer || null;
    },

    async getServices() {
        const response: any = await apiClient.get('/customer/services');
        return response?.data?.services || response?.services || [];
    },

    async createRequest(data: Record<string, any>) {
        const response: any = await apiClient.post('/customer/service-requests', data);
        return response?.data?.request || response?.request || null;
    },

    async getRequests(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/service-requests', { params });
        return {
            items: response?.data?.items || response?.data?.data || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getRequestById(id: string) {
        const response: any = await apiClient.get(`/customer/service-requests/${id}`);
        return response?.data?.request || response?.request || null;
    },

    async getJobs(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/jobs', { params });
        return {
            items: response?.data?.items || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getJobById(id: string) {
        const response: any = await apiClient.get(`/customer/jobs/${id}`);
        return response?.data?.job || response?.job || null;
    },

    async getJobTracking(id: string) {
        const response: any = await apiClient.get(`/customer/jobs/${id}/tracking`);
        return response?.data || response || null;
    },

    async getJobServiceReport(id: string) {
        const response: any = await apiClient.get(`/customer/jobs/${id}/service-report`);
        return response?.data || response || null;
    },

    async getHistory(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/history', { params });
        return {
            items: response?.data?.items || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getQuotations(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/quotations', { params });
        return {
            items: response?.data?.items || response?.data?.data || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getQuotationById(id: string) {
        const response: any = await apiClient.get(`/customer/quotations/${id}`);
        return response?.data?.quotation || response?.data || response?.quotation || response || null;
    },

    async acceptQuotation(id: string, data: Record<string, any> = {}) {
        const response: any = await apiClient.post(`/customer/quotations/${id}/accept`, data);
        return response?.data?.quotation || response?.quotation || response?.data || response;
    },

    async rejectQuotation(id: string, data: Record<string, any> = {}) {
        const response: any = await apiClient.post(`/customer/quotations/${id}/reject`, data);
        return response?.data?.quotation || response?.quotation || response?.data || response;
    },

    async getInvoices(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/invoices', { params });
        return {
            items: response?.data?.items || response?.data?.data || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getInvoiceById(id: string) {
        const response: any = await apiClient.get(`/customer/invoices/${id}`);
        return response?.data || response;
    },

    async initiateInvoicePayment(id: string) {
        const response: any = await apiClient.post(`/customer/invoices/${id}/pay`);
        return response?.data || response;
    },

    async verifyInvoicePayment(id: string, data: Record<string, any>) {
        const response: any = await apiClient.post(`/customer/invoices/${id}/verify-payment`, data);
        return response?.data || response;
    },

    async getPayments(params: Record<string, any> = {}) {
        const response: any = await apiClient.get('/customer/payments', { params });
        return {
            items: response?.data?.items || response?.data?.data || response?.items || [],
            pagination: response?.data?.pagination || response?.pagination || {},
        };
    },

    async getPaymentReceipt(paymentId: string) {
        const response: any = await apiClient.get(`/customer/payments/${paymentId}/receipt`);
        return response?.data || response;
    },

    async checkArea(lat: number, lng: number) {
        const response: any = await apiClient.get(`/customer/check-area?lat=${lat}&lng=${lng}`);
        return response?.data || response;
    },
};

export default customerPortalService;
