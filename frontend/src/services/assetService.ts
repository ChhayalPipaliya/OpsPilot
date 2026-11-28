import apiClient from './api';

export const assetService = {
    async getAssetById(id: string) {
        return apiClient.get(`/assets/${id}`);
    },

    async updateAsset(id: string, data: Record<string, any>) {
        return apiClient.put(`/assets/${id}`, data);
    },

    async archiveAsset(id: string) {
        return apiClient.delete(`/assets/${id}`);
    },
};

export default assetService;
