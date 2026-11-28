import apiClient from './api';

export const quotationService = {
    async listQuotations(params: Record<string, any> = {}) {
        const { search = '', status = '', customerId = '', requestId = '', page = 1, limit = 20 } = params;
        const query = new URLSearchParams();
        if (search) query.append('search', search);
        if (status) query.append('status', status);
        if (customerId) query.append('customerId', customerId);
        if (requestId) query.append('requestId', requestId);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        return apiClient.get(`/quotations?${query.toString()}`);
    },

    async getQuotationById(id: string) {
        return apiClient.get(`/quotations/${id}`);
    },

    async createQuotation(data: Record<string, any>) {
        return apiClient.post('/quotations', data);
    },

    async updateQuotation(id: string, data: Record<string, any>) {
        return apiClient.put(`/quotations/${id}`, data);
    },

    async sendQuotation(id: string) {
        return apiClient.post(`/quotations/${id}/send`);
    },

    async acceptQuotation(id: string, data: Record<string, any> = {}) {
        return apiClient.post(`/quotations/${id}/accept`, data);
    },

    async rejectQuotation(id: string, data: Record<string, any> = {}) {
        return apiClient.post(`/quotations/${id}/reject`, data);
    },

    async convertToJob(id: string, data: Record<string, any> = {}) {
        return apiClient.post(`/quotations/${id}/convert-to-job`, data);
    },

    async convertToInvoice(id: string) {
        return apiClient.post(`/invoices/from-quotation/${id}`);
    },

    async calculateTotals(data: Record<string, any>) {
        return apiClient.post('/quotations/calculate', data);
    },

    async deleteQuotation(id: string) {
        return apiClient.delete(`/quotations/${id}`);
    },
};

export default quotationService;
