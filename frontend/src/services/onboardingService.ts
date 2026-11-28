import apiClient from './api';

export const onboardingService = {
    async getStatus() {
        const res: any = await apiClient.get('/onboarding');
        return res?.data || res;
    },

    async updateBusiness(data: Record<string, any>) {
        const res: any = await apiClient.put('/onboarding/business', data);
        return res?.data || res;
    },

    async updateBusinessType(businessType: string) {
        const res: any = await apiClient.put('/onboarding/business-type', { businessType });
        return res?.data || res;
    },

    async getServices() {
        const res: any = await apiClient.get('/onboarding/services');
        return res?.data?.services || [];
    },

    async updateServices(services: any[]) {
        const res: any = await apiClient.put('/onboarding/services', { services });
        return res?.data?.services || [];
    },

    async updateSettings(settings: Record<string, any>) {
        const res: any = await apiClient.put('/onboarding/settings', settings);
        return res?.data || res;
    },

    async complete() {
        const res: any = await apiClient.post('/onboarding/complete');
        return res?.data || res;
    },
};

export default onboardingService;
