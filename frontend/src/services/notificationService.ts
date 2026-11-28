import apiClient from './api';

export const notificationService = {
    getInAppNotifications: (params: Record<string, any> = {}) => apiClient.get('/notifications', { params }),
    markAsRead: (id: string) => apiClient.put(`/notifications/${id}/read`),
    markAllAsRead: () => apiClient.put('/notifications/read-all'),

    getPreferences: () => apiClient.get('/notification-preferences'),
    updatePreferences: (preferences: Record<string, any>) => apiClient.put('/notification-preferences', { preferences }),

    getDeliveries: (params: Record<string, any> = {}) => apiClient.get('/notification-deliveries', { params }),

    listTemplates: (params: Record<string, any> = {}) => apiClient.get('/notification-templates', { params }),
    getTemplateById: (id: string) => apiClient.get(`/notification-templates/${id}`),
    createTemplate: (data: Record<string, any>) => apiClient.post('/notification-templates', data),
    updateTemplate: (id: string, data: Record<string, any>) => apiClient.put(`/notification-templates/${id}`, data),
    deleteTemplate: (id: string) => apiClient.delete(`/notification-templates/${id}`),

    listRules: () => apiClient.get('/automation-rules'),
    createRule: (data: Record<string, any>) => apiClient.post('/automation-rules', data),
    updateRule: (id: string, data: Record<string, any>) => apiClient.put(`/automation-rules/${id}`, data),
    deleteRule: (id: string) => apiClient.delete(`/automation-rules/${id}`),

    getCustomerCommunications: (customerId: string) => apiClient.get(`/customers/${customerId}/communications`),
};

export default notificationService;
