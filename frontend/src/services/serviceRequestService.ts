import apiClient from './api';

export const serviceRequestService = {
    async listRequests(params: Record<string, any> = {}) {
        const { search = '', status = '', priority = '', serviceId = '', customerId = '', page = 1, limit = 10 } = params;
        const query = new URLSearchParams();
        if (search) query.append('search', search);
        if (status) query.append('status', status);
        if (priority) query.append('priority', priority);
        if (serviceId) query.append('serviceId', serviceId);
        if (customerId) query.append('customerId', customerId);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        return apiClient.get(`/service-requests?${query.toString()}`);
    },

    async getRequestById(id: string) {
        return apiClient.get(`/service-requests/${id}`);
    },

    async createRequest(data: Record<string, any>) {
        return apiClient.post('/service-requests', data);
    },

    async updateRequest(id: string, data: Record<string, any>) {
        return apiClient.put(`/service-requests/${id}`, data);
    },

    async declineRequest(id: string, data: Record<string, any> = {}) {
        return apiClient.post(`/service-requests/${id}/decline`, data);
    },

    async checkArea(lat: number, lng: number) {
        return apiClient.get(`/service-requests/check-area?lat=${lat}&lng=${lng}`);
    },
};

export default serviceRequestService;
