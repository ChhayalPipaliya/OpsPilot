import apiClient from './api';

export const configService = {
    async getBusinessConfig() {
        const res: any = await apiClient.get('/config/business');
        return res?.data || res;
    },

    async getServices() {
        const res: any = await apiClient.get('/config/services');
        return res?.data?.services || [];
    },

    async getServiceByKey(serviceKey: string) {
        const res: any = await apiClient.get(`/config/services/${serviceKey}`);
        return res?.data || res;
    },

    async getWorkflows() {
        const res: any = await apiClient.get('/config/workflows');
        return res?.data?.workflows || null;
    },
};

export default configService;
