import apiClient from './api';

export const partService = {
    async listParts(params: Record<string, any> = {}) {
        const { search = '', category = '', isActive = '', page = 1, limit = 20 } = params;
        const query = new URLSearchParams();
        if (search) query.append('search', search);
        if (category) query.append('category', category);
        if (isActive !== '' && isActive !== undefined) query.append('isActive', String(isActive));
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res: any = await apiClient.get(`/parts?${query.toString()}`);
        return res?.data ?? res;
    },

    async getPartById(id: string) {
        const res: any = await apiClient.get(`/parts/${id}`);
        return res?.data ?? res;
    },

    async getLowStockParts() {
        const res: any = await apiClient.get('/parts/low-stock');
        return res?.data ?? res;
    },

    async createPart(data: Record<string, any>) {
        const res: any = await apiClient.post('/parts', data);
        return res?.data ?? res;
    },

    async updatePart(id: string, data: Record<string, any>) {
        const res: any = await apiClient.put(`/parts/${id}`, data);
        return res?.data ?? res;
    },

    async deletePart(id: string) {
        const res: any = await apiClient.delete(`/parts/${id}`);
        return res?.data ?? res;
    },

    async restockPart(id: string, data: Record<string, any>) {
        const res: any = await apiClient.post(`/parts/${id}/restock`, data);
        return res?.data ?? res;
    },

    async adjustStock(id: string, data: Record<string, any>) {
        const res: any = await apiClient.post(`/parts/${id}/adjust`, data);
        return res?.data ?? res;
    },

    async getPartMovements(id: string, params: Record<string, any> = {}) {
        const { page = 1, limit = 50 } = params;
        const query = new URLSearchParams();
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res: any = await apiClient.get(`/parts/${id}/movements?${query.toString()}`);
        return res?.data ?? res;
    },

    async getConsumptionReport(params: Record<string, any> = {}) {
        const { from = '', to = '', format = '' } = params;
        const query = new URLSearchParams();
        if (from) query.append('from', from);
        if (to) query.append('to', to);
        if (format) query.append('format', format);

        if (format === 'csv') {
            const res: any = await apiClient.get(`/reports/parts-consumption?${query.toString()}`, {
                responseType: 'blob',
            });
            return res?.data ?? res;
        }

        const res: any = await apiClient.get(`/reports/parts-consumption?${query.toString()}`);
        return res?.data ?? res;
    },
};

export default partService;
