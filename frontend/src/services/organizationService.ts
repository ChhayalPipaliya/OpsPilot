import apiClient from './api';

export const organizationService = {
    async getServiceArea() {
        return apiClient.get('/organizations/service-area');
    },

    async updateServiceArea(data: Record<string, any>) {
        return apiClient.patch('/organizations/service-area', data);
    },
};

export default organizationService;
