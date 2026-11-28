import apiClient from './api';

export const platformService = {
    getSummary: () => apiClient.get('/platform/summary'),

    getOrganizations: (params: Record<string, any> = {}) => apiClient.get('/platform/organizations', { params }),
    createOrganization: (data: Record<string, any>) => apiClient.post('/platform/organizations', data),
    getOrganization: (id: string) => apiClient.get(`/platform/organizations/${id}`),
    getOrganizationUsage: (id: string) => apiClient.get(`/platform/organizations/${id}/usage`),
    suspendOrganization: (id: string, data: Record<string, any>) => apiClient.post(`/platform/organizations/${id}/suspend`, data),
    reactivateOrganization: (id: string, data: Record<string, any>) => apiClient.post(`/platform/organizations/${id}/reactivate`, data),
    extendTrial: (id: string, data: Record<string, any>) => apiClient.post(`/platform/organizations/${id}/trial-extension`, data),

    getPlans: () => apiClient.get('/platform/plans'),
    createPlan: (data: Record<string, any>) => apiClient.post('/platform/plans', data),
    updatePlan: (id: string, data: Record<string, any>) => apiClient.put(`/platform/plans/${id}`, data),
    deactivatePlan: (id: string) => apiClient.post(`/platform/plans/${id}/deactivate`),

    getSubscriptions: (params: Record<string, any> = {}) => apiClient.get('/platform/subscriptions', { params }),
    getSubscription: (id: string) => apiClient.get(`/platform/subscriptions/${id}`),

    getPlatformUsage: (params: Record<string, any> = {}) => apiClient.get('/platform/usage', { params }),

    getEntitlements: (params: Record<string, any> = {}) => apiClient.get('/platform/entitlements', { params }),
    createEntitlement: (data: Record<string, any>) => apiClient.post('/platform/entitlements', data),
    updateEntitlement: (id: string, data: Record<string, any>) => apiClient.put(`/platform/entitlements/${id}`, data),
    deleteEntitlement: (id: string) => apiClient.delete(`/platform/entitlements/${id}`),

    getBusinessTypes: () => apiClient.get('/platform/business-types'),
    createBusinessType: (data: Record<string, any>) => apiClient.post('/platform/business-types', data),
    updateBusinessType: (id: string, data: Record<string, any>) => apiClient.put(`/platform/business-types/${id}`, data),

    getAuditLogs: (params: Record<string, any> = {}) => apiClient.get('/platform/audit-logs', { params }),

    getHealth: () => apiClient.get('/platform/health'),

    getDemoOrganizations: () => apiClient.get('/platform/demo'),

    getSettings: () => apiClient.get('/platform/settings'),
    updateSetting: (data: Record<string, any>) => apiClient.post('/platform/settings', data),
};

export default platformService;
