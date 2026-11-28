import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WhatsAppSettings from '../pages/Settings/WhatsAppSettings';
import WhatsAppInbox from '../pages/WhatsApp/WhatsAppInbox';
import whatsappService from '../services/whatsappService';
import notificationService from '../services/notificationService';

const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', () => ({
    useAuth: () => mockUseAuth(),
}));

vi.mock('../services/whatsappService', () => ({
    default: {
        getAccount: vi.fn(),
        getAnalytics: vi.fn(),
        connectAccount: vi.fn(),
        updateSettings: vi.fn(),
        disconnectAccount: vi.fn(),
        sendTestMessage: vi.fn(),
        listConversations: vi.fn(),
        getConversationMessages: vi.fn(),
        sendAgentReply: vi.fn(),
        resolveConversation: vi.fn(),
    },
}));

vi.mock('../services/notificationService', () => ({
    default: {
        listTemplates: vi.fn(),
    },
}));

describe('WhatsApp Management Dashboard & Inbox UI (Step 14)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Element.prototype.scrollIntoView = vi.fn();
        mockUseAuth.mockReturnValue({
            user: { id: 'u1', role: 'OWNER', name: 'Owner User' },
            organization: { id: 'o1', name: 'Apex Cooling' },
        });
        whatsappService.getAccount.mockResolvedValue({
            data: {
                data: {
                    connected: true,
                    account: {
                        wabaId: 'waba_123',
                        phoneNumberId: 'pn_123',
                        displayPhoneNumber: '+91 98765 43210',
                        verifiedName: 'Apex Cooling',
                        status: 'CONNECTED',
                        botEnabled: true,
                        aiEnabled: true,
                        botConfig: { configVersion: 2, supportedLanguages: ['en', 'gu'] },
                    },
                    telemetry: { webhookStatus: 'ACTIVE' },
                    sampleConfig: { greetingMessage: 'Sample Greeting' },
                },
            },
        });
        whatsappService.getAnalytics.mockResolvedValue({
            data: {
                data: {
                    analytics: {
                        conversations: { total_conversations: 14, open_handovers: 2, opted_out_count: 1 },
                        messages: { total_messages: 45, inbound_messages: 22, outbound_messages: 23 },
                        bookings: 6,
                        intents: [{ intent: 'BOOK_SERVICE', count: 8 }],
                        handovers: { open_count: 2, resolved_count: 4 },
                    },
                },
            },
        });
        notificationService.listTemplates.mockResolvedValue({
            data: { data: { templates: [{ id: 't1', name: 'Booking Confirmed', event_key: 'BOOKING_CONFIRMED', body_template: 'Your booking is confirmed.' }] } },
        });
    });

    it('renders Overview & Analytics, Connection, Bot & Languages, and Automation & Templates tabs', async () => {
        render(
            <MemoryRouter>
                <WhatsAppSettings />
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText('14')).toBeInTheDocument();
            expect(screen.getByText('BOOK_SERVICE')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('tab', { name: /Connection/i }));
        expect(screen.getByText('waba_123')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Test Message/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /Bot & Languages/i }));
        expect(screen.getByText(/Supported Languages/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /Automation & Templates/i }));
        expect(screen.getByText('Booking Confirmed')).toBeInTheDocument();
    });

    it('renders Customer Inbox, conversation detail, and Resolve & Resume Bot button', async () => {
        whatsappService.listConversations.mockResolvedValue({
            data: {
                data: {
                    conversations: [
                        {
                            id: 'conv_1',
                            customer_name: 'Rahul Patel',
                            customer_phone: '919800011223',
                            state: 'HUMAN_HANDOVER',
                            consent_status: 'OPTED_IN',
                            last_message_content: 'Need agent help',
                        },
                    ],
                },
            },
        });
        whatsappService.getConversationMessages.mockResolvedValue({
            data: {
                data: {
                    conversation: {
                        id: 'conv_1',
                        customer_name: 'Rahul Patel',
                        customer_phone: '919800011223',
                        state: 'HUMAN_HANDOVER',
                        consent_status: 'OPTED_IN',
                    },
                    messages: [
                        { id: 'm1', direction: 'INBOUND', content: 'Need agent help', created_at: new Date().toISOString() },
                    ],
                },
            },
        });

        render(
            <MemoryRouter>
                <WhatsAppInbox />
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getAllByText('Rahul Patel').length).toBeGreaterThan(0);
            expect(screen.getByRole('button', { name: /Resolve & Resume Bot/i })).toBeInTheDocument();
        });
    });
});
