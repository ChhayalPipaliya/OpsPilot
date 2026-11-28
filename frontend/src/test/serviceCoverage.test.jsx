import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { ServiceCoverageSettings } from '../pages/Settings/ServiceCoverageSettings';
import organizationService from '../services/organizationService';

vi.mock('../services/organizationService', () => ({
    default: {
        getServiceArea: vi.fn(),
        updateServiceArea: vi.fn(),
    },
}));

// Mock maplibre-gl
vi.mock('maplibre-gl', () => ({
    Map: vi.fn(() => ({
        addControl: vi.fn(),
        on: vi.fn((event, cb) => {
            if (event === 'load' && cb) cb();
        }),
        remove: vi.fn(),
        flyTo: vi.fn(),
        fitBounds: vi.fn(),
        addSource: vi.fn(),
        getSource: vi.fn(() => null),
        addLayer: vi.fn(),
        getLayer: vi.fn(() => null),
        removeLayer: vi.fn(),
        removeSource: vi.fn(),
        isStyleLoaded: vi.fn(() => true),
    })),
    Marker: vi.fn(() => ({
        setLngLat: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
        on: vi.fn(),
        getLngLat: vi.fn(() => ({ lat: 21.2227, lng: 72.8236 })),
    })),
    NavigationControl: vi.fn(),
    setWorkerUrl: vi.fn(),
}));

describe('ServiceCoverageSettings Component', () => {
    beforeEach(() => {
        organizationService.getServiceArea.mockResolvedValue({
            data: {
                serviceRadiusKm: 50,
                distanceMethod: 'STRAIGHT_LINE',
                allowApprovalZone: true,
                baseAddress: 'Surat, Gujarat',
                baseLatitude: 21.2227,
                baseLongitude: 72.8236,
                locationSet: true,
                routingProviderConfigured: false,
            },
        });
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('loads and displays 50 km radius with accurate zones', async () => {
        render(<ServiceCoverageSettings />);

        await waitFor(() => {
            expect(screen.getByText('Service Coverage Settings')).toBeInTheDocument();
        });

        expect(screen.getAllByText('50')[0]).toBeInTheDocument();
        expect(screen.getByText('Surat, Gujarat')).toBeInTheDocument();
        expect(screen.getByText('0 – 50 km')).toBeInTheDocument();
        expect(screen.getByText('50 – 75 km')).toBeInTheDocument();
    });

    it('updates radius when clicking quick preset buttons', async () => {
        render(<ServiceCoverageSettings />);

        await waitFor(() => {
            expect(screen.getByText('Service Coverage Settings')).toBeInTheDocument();
        });

        const preset25 = screen.getByRole('button', { name: '25 km' });
        fireEvent.click(preset25);

        expect(screen.getAllByText('25')[0]).toBeInTheDocument();
        expect(screen.getByText('0 – 25 km')).toBeInTheDocument();
    });
});
