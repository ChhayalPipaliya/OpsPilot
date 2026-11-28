import apiClient from './api';

export const whatsappService = {
    getAccount: () => apiClient.get('/whatsapp/account'),
    getAnalytics: () => apiClient.get('/whatsapp/analytics'),
    connectAccount: (data: {
        wabaId: string;
        phoneNumberId: string;
        accessToken: string;
        displayPhoneNumber?: string;
        verifiedName?: string;
        botConfig?: Record<string, any>;
    }) => apiClient.post('/whatsapp/connect', data),
    embeddedSignup: (data: Record<string, any>) => apiClient.post('/whatsapp/embedded-signup', data),
    updateSettings: (data: {
        botEnabled?: boolean;
        aiEnabled?: boolean;
        botConfig?: Record<string, any>;
    }) => apiClient.patch('/whatsapp/settings', data),
    sendTestMessage: (to: string, message?: string) =>
        apiClient.post('/whatsapp/test-message', { to, message }),
    disconnectAccount: () => apiClient.delete('/whatsapp/account'),

    listConversations: (params: { state?: string; limit?: number } = {}) =>
        apiClient.get('/whatsapp/conversations', { params }),
    getConversationMessages: (conversationId: string) =>
        apiClient.get(`/whatsapp/conversations/${conversationId}/messages`),
    sendAgentReply: (conversationId: string, message: string) =>
        apiClient.post(`/whatsapp/conversations/${conversationId}/reply`, { message }),
    resolveConversation: (conversationId: string) =>
        apiClient.post(`/whatsapp/conversations/${conversationId}/resolve`),
};

export default whatsappService;
