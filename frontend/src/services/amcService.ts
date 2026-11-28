import apiClient from './api';

export const amcService = {
    listAmcs: (params: Record<string, any> = {}) => apiClient.get('/amc-contracts', { params }),
    getAmcById: (id: string) => apiClient.get(`/amc-contracts/${id}`),
    createAmc: (data: Record<string, any>) => apiClient.post('/amc-contracts', data),
    updateAmc: (id: string, data: Record<string, any>) => apiClient.put(`/amc-contracts/${id}`, data),
};

export default amcService;
