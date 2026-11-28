import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from '../pages/Dashboard/Dashboard';
import { Sidebar } from '../components/Sidebar';

const { getSummaryMock } = vi.hoisted(() => ({
    getSummaryMock: vi.fn(),
}));

vi.mock('../services/dashboardService', () => ({
    default: {
        getSummaryMetrics: getSummaryMock,
        getUpcomingJobs: vi.fn().mockResolvedValue({ data: [] }),
        getRecentRequests: vi.fn().mockResolvedValue({ data: [] }),
        getRecentCustomers: vi.fn().mockResolvedValue({ data: [] }),
    },
}));

vi.mock('../services/ratingService', () => ({
    ratingService: {
        listRatings: vi.fn().mockResolvedValue({
            data: { items: [], stats: { averageRating: 4.8, totalReviews: 12 } },
        }),
    },
}));

let mockAuthState = {
    user: { role: 'OWNER', name: 'Owner User', email: 'owner@test.local' },
    organization: { id: 'org-1', name: 'Test Org', businessType: 'ac_hvac', businessTypeName: 'AC / HVAC' },
    logout: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
    useAuth: () => mockAuthState,
}));

vi.mock('../hooks/useEntitlements', () => ({
    useEntitlements: () => ({
        planKey: 'growth',
        planName: 'Growth',
        hasFeature: () => true,
    }),
}));

const makeSummary = (businessType, businessTypeName, orgName) => ({
    data: {
        organizationId: `org-${businessType}`,
        organizationName: orgName,
        businessType,
        businessTypeName,
        todayJobs: 3,
        openRequests: 5,
        activeJobs: 7,
        completedToday: 2,
        activeTechnicians: 4,
        totalCustomers: 20,
        totalAssets: 15,
        commonMetrics: {
            totalCustomers: 20,
            totalJobs: 25,
            pendingJobs: 7,
            completedJobs: 18,
            todayJobs: 3,
            totalRevenue: 45000,
            pendingPayments: 5000,
            activeTechnicians: 4,
        },
        businessMetrics: {
            jobsByCategory: [],
            activeAmcs: 6,
            expiringAmcs: 1,
            activeWarranties: 8,
            expiringWarranties: 2,
            totalParts: 30,
            lowStockParts: 3,
            pendingQuotations: 2,
            activeAutomations: 4,
            averageRating: 4.8,
            totalReviews: 12,
            emergencyJobs: 1,
            emergencyRequests: 2,
        },
        recentActivities: [],
        charts: {
            monthlyRevenue: [],
            jobStatus: [],
            technicianPerformance: [],
        },
        availableModules: ['dashboard', 'jobs'],
    },
});

describe('Business-Wise Dynamic Dashboard & Sidebar', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it.each([
        ['ac_hvac', 'AC / HVAC', 'Apex Cooling', 'AC Installation Jobs', 'AMC & Renewals'],
        ['solar', 'Solar', 'SunPeak Solar', 'Solar Installation Projects', 'Installation Projects'],
        ['ro_water_purifier', 'RO / Water Purifier', 'PureFlow Water', 'Filter Replacement', 'Filter & Cartridge Stock'],
        ['cctv_security', 'CCTV / Security', 'SecureVision', 'CCTV Installation', 'Security Installations'],
        ['appliance_repair', 'Appliance Repair', 'HomeFix Care', 'Washing Machine Services', 'Spare Parts Stock'],
        ['plumbing', 'Plumbing', 'AquaFix Plumbing', 'Leakage Repairs', 'Material & Fittings'],
        ['electrical', 'Electrical', 'VoltEdge Electrical', 'Safety Inspections', 'Electrical Projects'],
        ['cleaning', 'Cleaning', 'SparkPro Cleaning', 'Residential Cleaning', 'Cleaning Bookings'],
    ])(
        'renders %s dashboard widgets and sidebar modules',
        async (businessType, businessTypeName, orgName, expectedWidget, expectedSidebarModule) => {
            mockAuthState = {
                user: { role: 'OWNER', name: 'Owner User', email: 'owner@test.local' },
                organization: { id: `org-${businessType}`, name: orgName, businessType, businessTypeName },
                logout: vi.fn(),
            };
            getSummaryMock.mockResolvedValueOnce(makeSummary(businessType, businessTypeName, orgName));

            render(
                <MemoryRouter initialEntries={['/dashboard']}>
                    <Sidebar mobileOpen={false} setMobileOpen={vi.fn()} />
                    <Dashboard />
                </MemoryRouter>
            );

            expect(await screen.findByText(new RegExp(`${businessTypeName} Dashboard`, 'i'))).toBeInTheDocument();
            expect(screen.getByText(expectedWidget)).toBeInTheDocument();
            expect(screen.getAllByText(expectedSidebarModule).length).toBeGreaterThan(0);
        }
    );

    it('gracefully falls back when businessType is unknown or missing', async () => {
        mockAuthState = {
            user: { role: 'OWNER', name: 'Owner User', email: 'owner@test.local' },
            organization: { id: 'org-x', name: 'Unknown Trade Co', businessType: 'unknown_trade' },
            logout: vi.fn(),
        };
        getSummaryMock.mockResolvedValueOnce(makeSummary('unknown_trade', 'Unknown Trade', 'Unknown Trade Co'));

        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Dashboard />
            </MemoryRouter>
        );

        const matches = await screen.findAllByText('Unknown Trade Co');
        expect(matches.length).toBeGreaterThan(0);
        expect(screen.getByText(/Total Customers/i)).toBeInTheDocument();
    });
});
