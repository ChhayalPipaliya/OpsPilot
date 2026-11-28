import apiClient from './api';
import { Customer, Asset, ApiResponse } from '../types';

export interface CustomerListParams {
    search?: string;
    page?: number;
    limit?: number;
    includeArchived?: boolean;
}

export const customerService = {
    async listCustomers(params: CustomerListParams = {}): Promise<ApiResponse<{ customers: Customer[]; total: number }>> {
        const { search = '', page = 1, limit = 10, includeArchived = false } = params;
        const query = new URLSearchParams();
        if (search) query.append('search', search);
        if (page) query.append('page', String(page));
        if (limit) query.append('limit', String(limit));
        if (includeArchived) query.append('includeArchived', 'true');

        return apiClient.get(`/customers?${query.toString()}`);
    },

    async getCustomerById(id: string): Promise<ApiResponse<Customer>> {
        return apiClient.get(`/customers/${id}`);
    },

    async createCustomer(data: Partial<Customer>): Promise<ApiResponse<Customer>> {
        return apiClient.post('/customers', data);
    },

    async updateCustomer(id: string, data: Partial<Customer>): Promise<ApiResponse<Customer>> {
        return apiClient.put(`/customers/${id}`, data);
    },

    async archiveCustomer(id: string): Promise<ApiResponse<void>> {
        return apiClient.delete(`/customers/${id}`);
    },

    async listCustomerAssets(customerId: string): Promise<ApiResponse<Asset[]>> {
        return apiClient.get(`/customers/${customerId}/assets`);
    },

    async createCustomerAsset(customerId: string, data: Partial<Asset>): Promise<ApiResponse<Asset>> {
        return apiClient.post(`/customers/${customerId}/assets`, data);
    },
};

export default customerService;
