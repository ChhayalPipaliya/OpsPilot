import apiClient from './api';

export type DashboardRange = '7d' | '30d' | '90d' | 'all';

export const dashboardService = {
    async getSummaryMetrics(range: DashboardRange = '30d') {
        return apiClient.get(`/dashboard/summary?range=${encodeURIComponent(range)}`);
    },

    async getUpcomingJobs(limit: number = 5) {
        return apiClient.get(`/dashboard/upcoming-jobs?limit=${limit}`);
    },

    async getRecentRequests(limit: number = 5) {
        return apiClient.get(`/dashboard/recent-requests?limit=${limit}`);
    },

    async getRecentCustomers(limit: number = 5) {
        return apiClient.get(`/dashboard/recent-customers?limit=${limit}`);
    },
};

export default dashboardService;
