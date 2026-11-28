import apiClient from './api';

export const invoiceService = {
    listInvoices: async (params: Record<string, any> = {}) => {
        const res = await apiClient.get('/invoices', { params });
        return res;
    },

    getInvoiceById: async (id: string) => {
        const res = await apiClient.get(`/invoices/${id}`);
        return res;
    },

    generateFromJob: async (jobId: string) => {
        const res = await apiClient.post(`/invoices/from-job/${jobId}`);
        return res;
    },

    createInvoice: async (data: Record<string, any>) => {
        const res = await apiClient.post('/invoices', data);
        return res;
    },

    updateDraft: async (id: string, data: Record<string, any>) => {
        const res = await apiClient.put(`/invoices/${id}`, data);
        return res;
    },

    finalizeInvoice: async (id: string) => {
        const res = await apiClient.post(`/invoices/${id}/finalize`);
        return res;
    },

    voidInvoice: async (id: string, reason?: string) => {
        const res = await apiClient.post(`/invoices/${id}/void`, { reason });
        return res;
    },
};

export default invoiceService;
