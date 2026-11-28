import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

export interface CustomInternalRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

export interface ApiErrorResponse {
    message: string;
    status?: number;
    code?: string;
    errors?: unknown;
    isNetworkError?: boolean;
}

const API_BASE_URL: string = (import.meta as any).env?.VITE_API_URL || '/api/v1';
let currentAccessToken: string | null = localStorage.getItem('opspilot_access_token') || null;
let refreshPromise: Promise<any> | null = null;

export const setAccessToken = (token: string | null): void => {
    currentAccessToken = token;
    if (token) {
        localStorage.setItem('opspilot_access_token', token);
    } else {
        localStorage.removeItem('opspilot_access_token');
    }
};

export const getAccessToken = (): string | null => currentAccessToken;

const apiClient: AxiosInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        if (currentAccessToken) {
            config.headers.Authorization = `Bearer ${currentAccessToken}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => response.data,
    async (error) => {
        const originalRequest = error.config as CustomInternalRequestConfig;
        const status = error.response?.status;
        const url = originalRequest?.url || '';

        const isRefreshOrLogin = url.includes('/auth/refresh') || url.includes('/auth/login');
        if (status === 401 && originalRequest && !originalRequest._retry && !isRefreshOrLogin) {
            originalRequest._retry = true;
            let newAccessToken: string | null = null;
            try {
                if (!refreshPromise) {
                    const refreshUrl = `${API_BASE_URL.replace(/\/+$/, '')}/auth/refresh`;
                    refreshPromise = axios
                        .post(refreshUrl, {}, { withCredentials: true })
                        .finally(() => {
                            refreshPromise = null;
                        });
                }
                const refreshRes = await refreshPromise;
                newAccessToken = refreshRes.data?.data?.accessToken;
            } catch {
                setAccessToken(null);
                localStorage.removeItem('opspilot_user');
                localStorage.removeItem('opspilot_org');
            }

            if (newAccessToken) {
                setAccessToken(newAccessToken);
                originalRequest.headers = originalRequest.headers || {};
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                return apiClient(originalRequest);
            }
        }

        const message = error.response?.data?.message || error.message || 'An unexpected error occurred. Please try again.';
        const code = error.response?.data?.code;
        const errors = error.response?.data?.errors;

        const apiError: ApiErrorResponse = {
            message,
            status,
            code,
            errors,
            isNetworkError: !error.response,
        };

        return Promise.reject(apiError);
    }
);

export default apiClient;
