import apiClient, { setAccessToken } from './api';
import { User, Organization, ApiResponse } from '../types';

const ALLOW_OFFLINE_PREVIEW = (import.meta as any).env?.VITE_ENABLE_MOCK === 'true';
const simulateNetworkDelay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));

export interface LoginCredentials {
    email: string;
    password?: string;
    remember?: boolean;
    rememberMe?: boolean;
}

export interface RegisterData {
    ownerName: string;
    businessName: string;
    email: string;
    phone?: string;
    password?: string;
    businessType?: string;
}

export interface ResetPasswordData {
    email: string;
    otp: string;
    newPassword?: string;
    confirmPassword?: string;
}

export interface AuthSuccessPayload {
    user: User;
    organization?: Organization;
    accessToken: string;
}

export const authService = {
    async login(credentials: LoginCredentials): Promise<ApiResponse<AuthSuccessPayload>> {
        try {
            const response = await apiClient.post<any, ApiResponse<AuthSuccessPayload>>('/auth/login', credentials);
            if (response?.data?.accessToken) {
                setAccessToken(response.data.accessToken);
                localStorage.setItem('opspilot_user', JSON.stringify(response.data.user));
                if (response.data.organization) {
                    localStorage.setItem('opspilot_org', JSON.stringify(response.data.organization));
                } else {
                    localStorage.removeItem('opspilot_org');
                }
            }
            return response;
        } catch (error: any) {
            if (ALLOW_OFFLINE_PREVIEW && error.isNetworkError) {
                await simulateNetworkDelay(600);

                if (credentials.email === 'error@opspilot.com') {
                    throw {
                        message: 'Invalid email or password.',
                        status: 401,
                    };
                }

                const mockData: ApiResponse<AuthSuccessPayload> = {
                    success: true,
                    message: 'Login successful (UI Preview Mode)',
                    data: {
                        user: {
                            id: 'usr_preview_01',
                            name: credentials.email.split('@')[0] || 'Field Operations Lead',
                            email: credentials.email,
                            role: 'OWNER',
                        },
                        organization: {
                            id: 'org_preview_01',
                            name: 'Apex Field Services',
                            slug: 'apex-field-services',
                            businessType: 'ac_hvac',
                        },
                        accessToken: 'preview_demo_jwt_token',
                    },
                };

                setAccessToken(mockData.data!.accessToken);
                localStorage.setItem('opspilot_user', JSON.stringify(mockData.data!.user));
                localStorage.setItem('opspilot_org', JSON.stringify(mockData.data!.organization));
                return mockData;
            }
            throw error;
        }
    },

    async demoLogin(demoKey: string): Promise<ApiResponse<AuthSuccessPayload>> {
        const response = await apiClient.post<any, ApiResponse<AuthSuccessPayload>>('/auth/demo-login', { demoKey });
        if (response?.data?.accessToken) {
            setAccessToken(response.data.accessToken);
            localStorage.setItem('opspilot_user', JSON.stringify(response.data.user));
            if (response.data.organization) {
                localStorage.setItem('opspilot_org', JSON.stringify(response.data.organization));
            } else {
                localStorage.removeItem('opspilot_org');
            }
        }
        return response;
    },

    async getDemoConfig(): Promise<{ enabled: boolean }> {
        try {
            const response = await apiClient.get<any, ApiResponse<{ enabled: boolean }>>('/auth/demo-config');
            return response?.data || { enabled: true };
        } catch {
            return { enabled: true };
        }
    },

    async platformDemoLogin(): Promise<ApiResponse<AuthSuccessPayload>> {
        const response = await apiClient.post<any, ApiResponse<AuthSuccessPayload>>('/auth/demo-login', { demoKey: 'platform_admin' });
        if (response?.data?.accessToken) {
            setAccessToken(response.data.accessToken);
            localStorage.setItem('opspilot_user', JSON.stringify(response.data.user));
            localStorage.removeItem('opspilot_org');
        }
        return response;
    },

    async register(onboardingData: RegisterData): Promise<ApiResponse<AuthSuccessPayload>> {
        try {
            const response = await apiClient.post<any, ApiResponse<AuthSuccessPayload>>('/auth/register', onboardingData);
            if (response?.data?.accessToken) {
                setAccessToken(response.data.accessToken);
                localStorage.setItem('opspilot_user', JSON.stringify(response.data.user));
                localStorage.setItem('opspilot_org', JSON.stringify(response.data.organization));
            }
            return response;
        } catch (error: any) {
            if (ALLOW_OFFLINE_PREVIEW && error.isNetworkError) {
                await simulateNetworkDelay(700);

                if (onboardingData.email === 'existing@opspilot.com') {
                    throw {
                        message: 'An account with this email address already exists.',
                        status: 409,
                    };
                }

                const mockData: ApiResponse<AuthSuccessPayload> = {
                    success: true,
                    message: 'Registration successful! (UI Preview Mode)',
                    data: {
                        user: {
                            id: 'usr_preview_' + Date.now().toString(36),
                            name: onboardingData.ownerName,
                            email: onboardingData.email,
                            phone: onboardingData.phone,
                            role: 'OWNER',
                        },
                        organization: {
                            id: 'org_preview_' + Date.now().toString(36),
                            name: onboardingData.businessName,
                            slug: onboardingData.businessName.toLowerCase().replace(/\s+/g, '-'),
                            businessType: onboardingData.businessType,
                        },
                        accessToken: 'preview_demo_jwt_token',
                    },
                };

                setAccessToken(mockData.data!.accessToken);
                localStorage.setItem('opspilot_user', JSON.stringify(mockData.data!.user));
                localStorage.setItem('opspilot_org', JSON.stringify(mockData.data!.organization));
                return mockData;
            }
            throw error;
        }
    },

    async forgotPassword(email: string): Promise<ApiResponse<{ devOtp?: string }>> {
        try {
            return await apiClient.post<any, ApiResponse<{ devOtp?: string }>>('/auth/forgot-password', { email });
        } catch (error: any) {
            if (ALLOW_OFFLINE_PREVIEW && error.isNetworkError) {
                await simulateNetworkDelay(500);

                return {
                    success: true,
                    message: 'If an account exists with this email address, a 6-digit verification code has been dispatched.',
                    data: {
                        devOtp: '123456',
                    },
                };
            }
            throw error;
        }
    },

    async resetPassword(resetData: ResetPasswordData): Promise<ApiResponse<void>> {
        try {
            return await apiClient.post<any, ApiResponse<void>>('/auth/reset-password', resetData);
        } catch (error: any) {
            if (ALLOW_OFFLINE_PREVIEW && error.isNetworkError) {
                await simulateNetworkDelay(600);

                if (resetData.otp !== '123456') {
                    throw {
                        message: 'Invalid verification code. (Use 123456 for preview mode)',
                        status: 400,
                    };
                }

                return {
                    success: true,
                    message: 'Your password has been reset successfully. You may now log in.',
                };
            }
            throw error;
        }
    },

    async me(): Promise<ApiResponse<{ user: User; organization?: Organization }> | null> {
        try {
            return await apiClient.get<any, ApiResponse<{ user: User; organization?: Organization }>>('/auth/me');
        } catch {
            return null;
        }
    },

    async logout(): Promise<void> {
        try {
            await apiClient.post('/auth/logout');
        } catch {
            // ignore logout network errors
        } finally {
            setAccessToken(null);
            localStorage.removeItem('opspilot_user');
            localStorage.removeItem('opspilot_org');
        }
    },
};
