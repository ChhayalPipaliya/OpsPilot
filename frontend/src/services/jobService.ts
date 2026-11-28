import apiClient from './api';
import { Job, JobStatus, JobPriority, ApiResponse } from '../types';

export interface JobListParams {
    search?: string;
    status?: JobStatus | string;
    priority?: JobPriority | string;
    technicianId?: string;
    customerId?: string;
    date?: string;
    page?: number;
    limit?: number;
}

export const jobService = {
    async listJobs(params: JobListParams = {}): Promise<ApiResponse<{ jobs: Job[]; total: number }>> {
        const { search = '', status = '', priority = '', technicianId = '', customerId = '', date = '', page = 1, limit = 10 } = params;
        const query = new URLSearchParams();
        if (search) query.append('search', search);
        if (status) query.append('status', status);
        if (priority) query.append('priority', priority);
        if (technicianId) query.append('technicianId', technicianId);
        if (customerId) query.append('customerId', customerId);
        if (date) query.append('date', date);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));

        return apiClient.get(`/jobs?${query.toString()}`);
    },

    async getJobById(id: string): Promise<ApiResponse<Job>> {
        return apiClient.get(`/jobs/${id}`);
    },

    async createJob(data: Partial<Job>): Promise<ApiResponse<Job>> {
        return apiClient.post('/jobs', data);
    },

    async assignTechnician(id: string, data: { technicianId: string; notes?: string }): Promise<ApiResponse<Job>> {
        return apiClient.post(`/jobs/${id}/assign`, data);
    },

    async scheduleJob(id: string, data: { scheduledDate: string; timeSlot?: string }): Promise<ApiResponse<Job>> {
        return apiClient.post(`/jobs/${id}/schedule`, data);
    },

    async updateJobStatus(id: string, data: { status: JobStatus | string; notes?: string; latitude?: number; longitude?: number }): Promise<ApiResponse<Job>> {
        return apiClient.patch(`/jobs/${id}/status`, data);
    },

    async getServiceReport(id: string): Promise<ApiResponse<any>> {
        return apiClient.get(`/jobs/${id}/service-report`);
    },

    async getServiceReportHtml(id: string): Promise<string> {
        return apiClient.get(`/jobs/${id}/service-report?format=html`, {
            headers: { Accept: 'text/html' },
            responseType: 'text',
        });
    },

    async downloadServiceReportPdf(id: string, fallbackFilename: string | null = null): Promise<boolean> {
        const responseData = await apiClient.get<any, any>(`/jobs/${id}/service-report?format=pdf`, {
            responseType: 'blob',
            headers: { Accept: 'application/pdf' },
        });

        const pdfBlob = responseData instanceof Blob ? responseData : new Blob([responseData], { type: 'application/pdf' });
        const blobUrl = window.URL.createObjectURL(pdfBlob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.setAttribute('download', fallbackFilename || `Service-Report-${id}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(blobUrl);
        return true;
    },
};

export default jobService;
