import apiClient from './api';

export const ratingService = {
    async createRating(data: Record<string, any>) {
        const res: any = await apiClient.post('/ratings', data);
        return res?.data ?? res;
    },

    async getMyRatings(params: Record<string, any> = {}) {
        const { page = 1, limit = 20 } = params;
        const query = new URLSearchParams();
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res: any = await apiClient.get(`/ratings/me?${query.toString()}`);
        return res?.data ?? res;
    },

    async getJobRating(jobId: string) {
        const res: any = await apiClient.get(`/ratings/job/${jobId}`);
        return res?.data ?? res;
    },

    async listRatings(params: Record<string, any> = {}) {
        const { technicianId = '', rating = '', hasReply = '', from = '', to = '', page = 1, limit = 20 } = params;
        const query = new URLSearchParams();
        if (technicianId) query.append('technicianId', technicianId);
        if (rating) query.append('rating', rating);
        if (hasReply !== '' && hasReply !== undefined) query.append('hasReply', String(hasReply));
        if (from) query.append('from', from);
        if (to) query.append('to', to);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res = await apiClient.get(`/ratings?${query.toString()}`);
        return res;
    },

    async replyToRating(id: string, data: Record<string, any>) {
        const res: any = await apiClient.post(`/ratings/${id}/reply`, data);
        return res?.data ?? res;
    },

    async unpublishRating(id: string) {
        const res: any = await apiClient.post(`/ratings/${id}/unpublish`);
        return res?.data ?? res;
    },

    async publishRating(id: string) {
        const res: any = await apiClient.post(`/ratings/${id}/publish`);
        return res?.data ?? res;
    },

    async getPublicRatings(providerIdOrSlug: string, params: Record<string, any> = {}) {
        const { page = 1, limit = 10 } = params;
        const query = new URLSearchParams();
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        const res: any = await apiClient.get(`/marketplace/providers/${providerIdOrSlug}/ratings?${query.toString()}`);
        return res?.data ?? res;
    },

    async getTechnicianSnippet() {
        const res: any = await apiClient.get('/ratings/technician-snippet');
        return res?.data ?? res;
    },
};

export default ratingService;
