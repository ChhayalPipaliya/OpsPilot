import apiClient from './api';

export interface LocationEventData {
    eventType: string;
    latitude: number;
    longitude: number;
    accuracyMeters?: number | null;
    addressText?: string | null;
}

export interface SaveExecutionData {
    diagnosisNotes?: string;
    workPerformed?: string;
    checklistResponses?: any[];
    statusReason?: string | null;
}

export interface AddPartData {
    partId?: string | null;
    partName: string;
    partNumber?: string;
    quantity?: number;
    unitCost?: number;
    notes?: string;
}

export interface UploadMediaData {
    stage: string;
    base64Data: string;
    originalFilename: string;
    mimeType: string;
    description?: string;
    metadata?: Record<string, any>;
}

export interface CustomerApprovalData {
    otp: string;
    signerName?: string | null;
    signerRole?: string;
    notes?: string;
}

export interface DigitalSignatureData {
    signerName: string;
    signatureData: string;
    notes?: string;
}

export const technicianService = {
    async getTechnicianJobs(params: { tab?: string; search?: string } = {}) {
        const { tab = 'ALL', search = '' } = params;
        const query = new URLSearchParams();
        if (tab) query.append('tab', tab);
        if (search) query.append('search', search);

        return apiClient.get(`/technician/jobs?${query.toString()}`);
    },

    async getTechnicianJobById(id: string) {
        return apiClient.get(`/technician/jobs/${id}`);
    },

    async updateJobStatus(id: string, { status, notes = '', cancelReason = '' }: { status: string; notes?: string; cancelReason?: string }) {
        return apiClient.put(`/jobs/${id}/status`, { status, notes, cancelReason });
    },

    async updateCustomFields(id: string, customFieldsData: Record<string, any>) {
        return apiClient.put(`/jobs/${id}/custom-fields`, { customFieldsData });
    },

    async recordLocationEvent(id: string, { eventType, latitude, longitude, accuracyMeters = null, addressText = null }: LocationEventData) {
        return apiClient.post(`/jobs/${id}/location-events`, {
            eventType,
            latitude,
            longitude,
            accuracyMeters,
            addressText,
        });
    },

    async getLocationEvents(id: string) {
        return apiClient.get(`/jobs/${id}/location-events`);
    },

    async saveExecution(id: string, { diagnosisNotes, workPerformed, checklistResponses = [], statusReason = null }: SaveExecutionData) {
        return apiClient.put(`/jobs/${id}/execution`, {
            diagnosisNotes,
            workPerformed,
            checklistResponses,
            statusReason,
        });
    },

    async addPart(id: string, { partId = null, partName, partNumber = '', quantity = 1, unitCost = 0, notes = '' }: AddPartData) {
        return apiClient.post(`/jobs/${id}/parts`, {
            partId,
            partName,
            partNumber,
            quantity,
            unitCost,
            notes,
        });
    },

    async uploadMedia(id: string, { stage, base64Data, originalFilename, mimeType, description = '', metadata = {} }: UploadMediaData) {
        return apiClient.post(`/jobs/${id}/media`, {
            stage,
            base64Data,
            originalFilename,
            mimeType,
            description,
            metadata,
        });
    },

    async getMedia(id: string, stage: string | null = null) {
        const url = stage ? `/jobs/${id}/media?stage=${stage}` : `/jobs/${id}/media`;
        return apiClient.get(url);
    },

    async deleteMedia(id: string, mediaId: string) {
        return apiClient.delete(`/jobs/${id}/media/${mediaId}`);
    },

    async requestCustomerApproval(id: string) {
        return apiClient.post(`/jobs/${id}/customer-approval/request`);
    },

    async verifyCustomerApproval(id: string, { otp, signerName = null, signerRole = 'CUSTOMER', notes = '' }: CustomerApprovalData) {
        return apiClient.post(`/jobs/${id}/customer-approval/verify`, {
            otp,
            signerName,
            signerRole,
            notes,
        });
    },

    async saveDigitalSignature(id: string, { signerName, signatureData, notes = '' }: DigitalSignatureData) {
        return apiClient.post(`/jobs/${id}/customer-approval/signature`, {
            signerName,
            signatureData,
            notes,
        });
    },

    async getServiceReport(id: string) {
        return apiClient.get(`/jobs/${id}/service-report`);
    },

    async getServiceReportHtml(id: string) {
        return apiClient.get(`/jobs/${id}/service-report?format=html`, {
            headers: { Accept: 'text/html' },
            responseType: 'text',
        });
    },

    async downloadServiceReportPdf(id: string, fallbackFilename: string | null = null) {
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

    async getActivityTimeline(id: string) {
        return apiClient.get(`/jobs/${id}/activity`);
    },

    async getAssetPassport(assetId: string) {
        return apiClient.get(`/assets/${assetId}/passport`);
    },
};

export default technicianService;
