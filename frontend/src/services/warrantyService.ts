import apiClient from './api';

export const warrantyService = {
    listWarranties: (params: Record<string, any> = {}) => apiClient.get('/warranties', { params }),
    getWarrantyById: (id: string) => apiClient.get(`/warranties/${id}`),
    createWarranty: (data: Record<string, any>) => apiClient.post('/warranties', data),
    updateWarranty: (id: string, data: Record<string, any>) => apiClient.put(`/warranties/${id}`, data),
};

export default warrantyService;
