import apiClient from './api';

export const expenseService = {
    async listExpenses(params: Record<string, any> = {}) {
        const { status = '', categoryId = '', technicianId = '', jobId = '', from = '', to = '', page = 1, limit = 20 } = params;
        const query = new URLSearchParams();
        if (status) query.append('status', status);
        if (categoryId) query.append('categoryId', categoryId);
        if (technicianId) query.append('technicianId', technicianId);
        if (jobId) query.append('jobId', jobId);
        if (from) query.append('from', from);
        if (to) query.append('to', to);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res: any = await apiClient.get(`/expenses?${query.toString()}`);
        return res?.data ?? res;
    },

    async getExpenseById(id: string) {
        const res: any = await apiClient.get(`/expenses/${id}`);
        return res?.data ?? res;
    },

    async createExpense(data: Record<string, any>) {
        const res: any = await apiClient.post('/expenses', data);
        return res?.data ?? res;
    },

    async approveExpense(id: string) {
        const res: any = await apiClient.post(`/expenses/${id}/approve`);
        return res?.data ?? res;
    },

    async rejectExpense(id: string, data: Record<string, any> = {}) {
        const res: any = await apiClient.post(`/expenses/${id}/reject`, data);
        return res?.data ?? res;
    },

    async getExpenseSummary(params: Record<string, any> = {}) {
        const { from = '', to = '', format = '' } = params;
        const query = new URLSearchParams();
        if (from) query.append('from', from);
        if (to) query.append('to', to);
        if (format) query.append('format', format);

        if (format === 'csv') {
            const res: any = await apiClient.get(`/expenses/summary?${query.toString()}`, {
                responseType: 'blob',
            });
            return res?.data ?? res;
        }

        const res: any = await apiClient.get(`/expenses/summary?${query.toString()}`);
        return res?.data ?? res;
    },

    async getCategories() {
        const res: any = await apiClient.get('/expenses/categories');
        return res?.data ?? res;
    },

    async createCategory(data: Record<string, any>) {
        const res: any = await apiClient.post('/expenses/categories', data);
        return res?.data ?? res;
    },
};

export default expenseService;
