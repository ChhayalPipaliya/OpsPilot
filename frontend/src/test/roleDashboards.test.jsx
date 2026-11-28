import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from '../pages/Dashboard/Dashboard';

vi.mock('../services/dashboardService', () => ({
    default: {
        getSummaryMetrics: vi.fn().mockResolvedValue({
            data: {
                todayJobs: 5,
                openRequests: 14,
                activeJobs: 12,
                completedToday: 4,
                activeTechnicians: 4,
                totalCustomers: 48,
                totalAssets: 32,
            },
        }),
        getUpcomingJobs: vi.fn().mockResolvedValue({
            data: [
                { id: '1', job_number: 'JOB-2025-101', title: 'AC Gas Charging', customer_name: 'Rajesh Patel', status: 'IN_PROGRESS' },
            ],
        }),
        getRecentRequests: vi.fn().mockResolvedValue({
            data: [
                { id: '1', request_number: 'REQ-AC-001', title: 'AC gas charging and leak arrest', status: 'NEW', priority: 'URGENT' },
            ],
        }),
        getRecentCustomers: vi.fn().mockResolvedValue({
            data: [
                { id: '1', name: 'Rajesh Patel', city: 'Mumbai', phone: '+91 98201 11223' },
            ],
        }),
    },
}));

vi.mock('../services/ratingService', () => ({
    ratingService: {
        listRatings: vi.fn().mockResolvedValue({
            data: {
                items: [],
                stats: { averageRating: 4.9, totalReviews: 48 },
            },
        }),
    },
}));

let mockUser = { role: 'OWNER', name: 'Rajesh Patel', email: 'demo@opspilot.local' };
let mockOrg = { name: 'Apex Cooling Services', businessTypeName: 'AC / HVAC' };

vi.mock('../context/AuthContext', () => ({
    useAuth: () => ({
        user: mockUser,
        organization: mockOrg,
    }),
}));

describe('Role-Specific Dashboards (Owner, Admin, Dispatcher)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders Owner Dashboard with executive financial health and subscription controls', async () => {
        mockUser = { role: 'OWNER', name: 'Rajesh Patel', email: 'demo@opspilot.local' };
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Dashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Business Owner Console/i)).toBeInTheDocument();
        expect(screen.getByText(/Executive Financial & Business Control/i)).toBeInTheDocument();
        expect(screen.getByText(/Monthly Revenue/i)).toBeInTheDocument();
        expect(screen.getByText(/Manage Subscription/i)).toBeInTheDocument();
        expect(screen.getByText(/Recent Invoices & Collections/i)).toBeInTheDocument();
    });

    it('renders Admin Dashboard with fleet management, inventory status, and triage queue', async () => {
        mockUser = { role: 'ADMIN', name: 'Pooja Mehta', email: 'admin.ac@opspilot.local' };
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Dashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Administrator Console/i)).toBeInTheDocument();
        expect(screen.getByText(/Operations & Fleet Management/i)).toBeInTheDocument();
        expect(screen.getByText(/Field Technician Roster/i)).toBeInTheDocument();
        expect(screen.getByText(/Critical Spare Parts Inventory/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Inventory & Parts/i })).toBeInTheDocument();
    });

    it('renders Dispatcher Dashboard with immediate dispatch queue and live technician availability', async () => {
        mockUser = { role: 'DISPATCHER', name: 'Kavita Dispatcher', email: 'dispatcher.ac@opspilot.local' };
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Dashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Live Dispatcher Console/i)).toBeInTheDocument();
        expect(screen.getByText(/Field Scheduling & Queue Dispatch/i)).toBeInTheDocument();
        expect(screen.getByText(/Immediate Dispatch Queue/i)).toBeInTheDocument();
        expect(screen.getByText(/Technician Dispatch Availability/i)).toBeInTheDocument();
        expect(screen.getByText(/Check Service Radius/i)).toBeInTheDocument();
    });

    it('removes role-switcher controls and strictly locks dashboard view to authenticated user role', async () => {
        mockUser = { role: 'DISPATCHER', name: 'Kavita Dispatcher', email: 'dispatcher.ac@opspilot.local' };
        render(
            <MemoryRouter initialEntries={['/dashboard/owner']}>
                <Dashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Live Dispatcher Console/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /👑 Owner/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /🛡️ Admin/i })).not.toBeInTheDocument();
        expect(screen.queryByText(/Business Owner Console/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Manage Subscription/i)).not.toBeInTheDocument();
    });
});
