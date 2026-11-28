import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Login } from '../pages/Auth/Login';
import { ForgotPassword } from '../pages/Auth/ForgotPassword';

const {
    loginMock,
    demoLoginMock,
    getDemoConfigMock,
    forgotPasswordMock,
    resetPasswordMock,
    useAuthMock,
} = vi.hoisted(() => ({
    loginMock: vi.fn(),
    demoLoginMock: vi.fn(),
    getDemoConfigMock: vi.fn(),
    forgotPasswordMock: vi.fn(),
    resetPasswordMock: vi.fn(),
    useAuthMock: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
    useAuth: useAuthMock,
}));

vi.mock('../services/authService', () => ({
    authService: {
        getDemoConfig: getDemoConfigMock,
        forgotPassword: forgotPasswordMock,
        resetPassword: resetPasswordMock,
    },
}));

const LocationProbe = () => {
    const location = useLocation();
    return <p data-testid="current-path">{location.pathname}</p>;
};

const renderLogin = () => render(
    <MemoryRouter initialEntries={['/login']}>
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<LocationProbe />} />
        </Routes>
    </MemoryRouter>
);

const renderForgotPassword = () => render(
    <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="*" element={<LocationProbe />} />
        </Routes>
    </MemoryRouter>
);

const demoResponse = (role) => ({ data: { user: { role } } });

const openRolesTab = () => {
    fireEvent.click(screen.getByRole('button', { name: /Roles/i }));
};

describe('Demo Quick Login', () => {
    beforeEach(() => {
        getDemoConfigMock.mockResolvedValue({ data: { enabled: true } });
        useAuthMock.mockReturnValue({
            login: loginMock,
            demoLogin: demoLoginMock,
            isAuthenticated: false,
            user: null,
        });
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it.each([
        ['Business Owner', 'role_owner', 'OWNER', '/dashboard'],
        ['Administrator', 'role_admin', 'ADMIN', '/dashboard'],
        ['Dispatcher', 'role_dispatcher', 'DISPATCHER', '/dashboard'],
        ['Field Technician', 'role_technician', 'TECHNICIAN', '/technician'],
        ['Platform Administrator', 'role_platform_admin', 'PLATFORM_ADMIN', '/platform'],
        ['Tenant Customer', 'role_customer', 'CUSTOMER', '/customer'],
    ])('redirects %s using the authenticated %s role', async (_label, demoKey, role, destination) => {
        demoLoginMock.mockResolvedValueOnce(demoResponse(role));
        renderLogin();

        openRolesTab();
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${_label}`, 'i') }));

        await waitFor(() => {
            expect(demoLoginMock).toHaveBeenCalledWith(demoKey);
            expect(screen.getByTestId('current-path')).toHaveTextContent(destination);
        });
    });

    it.each([
        ['AC / HVAC', 'ac_hvac'],
        ['Solar', 'solar'],
        ['RO / Water Purifier', 'ro_water_purifier'],
        ['CCTV / Security', 'cctv_security'],
        ['Appliance Repair', 'appliance_repair'],
        ['Plumbing', 'plumbing'],
        ['Electrical', 'electrical'],
        ['Cleaning', 'cleaning'],
    ])('authenticates %s business demo option', async (label, demoKey) => {
        demoLoginMock.mockResolvedValueOnce(demoResponse('OWNER'));
        renderLogin();

        fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`, 'i') }));

        await waitFor(() => {
            expect(demoLoginMock).toHaveBeenCalledWith(demoKey);
            expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
        });
    });

    it('keeps Business (8) and Roles (6) tabs while removing Customer Demo tab and cards', () => {
        renderLogin();

        expect(screen.getByRole('button', { name: /Business \(8\)/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Roles \(6\)/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Customer \(/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /AC \/ HVAC Customer/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Cleaning Customer/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Super Admin/i })).not.toBeInTheDocument();

        openRolesTab();
        expect(screen.getByRole('button', { name: /Tenant Customer/i })).toBeInTheDocument();
    });

    it('prevents duplicate requests and displays demo login failures', async () => {
        let resolveLogin;
        demoLoginMock.mockReturnValueOnce(new Promise((resolve) => {
            resolveLogin = resolve;
        }));
        renderLogin();

        openRolesTab();
        const ownerCard = screen.getByRole('button', { name: /Business Owner/i });
        fireEvent.click(ownerCard);
        fireEvent.click(ownerCard);
        expect(demoLoginMock).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Signing in...')).toBeInTheDocument();

        await act(async () => {
            resolveLogin(demoResponse('OWNER'));
        });
        await waitFor(() => expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard'));

        demoLoginMock.mockRejectedValueOnce({ message: 'Demo workspace is unavailable.' });
        cleanup();
        renderLogin();
        openRolesTab();
        fireEvent.click(screen.getByRole('button', { name: /Field Technician/i }));
        expect(await screen.findByText('Demo workspace is unavailable.')).toBeInTheDocument();
    });
});

describe('Login Form Validation & Submission', () => {
    beforeEach(() => {
        getDemoConfigMock.mockResolvedValue({ enabled: true });
        useAuthMock.mockReturnValue({
            login: loginMock,
            demoLogin: demoLoginMock,
            isAuthenticated: false,
            user: null,
        });
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('validates empty and invalid fields and clears errors on correction', async () => {
        renderLogin();

        const emailInput = screen.getByLabelText(/Work Email Address/i);
        const passwordInput = screen.getByLabelText(/^Password/i);
        const submitBtn = screen.getByRole('button', { name: /Sign In/i });

        fireEvent.click(submitBtn);
        expect(await screen.findByText('Email is required')).toBeInTheDocument();
        expect(screen.getByText('Password is required')).toBeInTheDocument();
        expect(loginMock).not.toHaveBeenCalled();

        fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
        fireEvent.blur(emailInput);
        expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument();

        fireEvent.change(emailInput, { target: { value: 'owner@company.com' } });
        expect(screen.queryByText('Please enter a valid email address')).not.toBeInTheDocument();

        fireEvent.change(passwordInput, { target: { value: '  MyPass@123  ' } });
        expect(screen.queryByText('Password is required')).not.toBeInTheDocument();

        loginMock.mockResolvedValueOnce({ data: { user: { role: 'OWNER' } } });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(loginMock).toHaveBeenCalledWith({
                email: 'owner@company.com',
                password: '  MyPass@123  ',
                rememberMe: false,
            });
        });
    });

    it('displays backend error when login fails', async () => {
        loginMock.mockRejectedValueOnce({ message: 'Invalid email or password.' });
        renderLogin();

        fireEvent.change(screen.getByLabelText(/Work Email Address/i), { target: { value: 'owner@company.com' } });
        fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'WrongPass@1' } });
        fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

        expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
    });
});

describe('Forgot Password Flow', () => {
    beforeEach(() => {
        useAuthMock.mockReturnValue({
            login: loginMock,
            demoLogin: demoLoginMock,
            isAuthenticated: false,
            user: null,
        });
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('validates email, OTP, special-character password rule, and submits reset', async () => {
        forgotPasswordMock.mockResolvedValueOnce({
            message: 'If an account exists, a 6-digit verification code has been dispatched.',
            data: { devOtp: '654321' },
        });
        resetPasswordMock.mockResolvedValueOnce({ success: true });

        renderForgotPassword();

        fireEvent.click(screen.getByRole('button', { name: /Send Reset Code/i }));
        expect(await screen.findByText('Email is required')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(/Work Email Address/i), { target: { value: 'customer@example.com' } });
        fireEvent.click(screen.getByRole('button', { name: /Send Reset Code/i }));

        expect(await screen.findByText('Enter Verification Code')).toBeInTheDocument();
        expect(forgotPasswordMock).toHaveBeenCalledWith('customer@example.com');

        fireEvent.click(screen.getByRole('button', { name: /Auto-fill/i }));
        fireEvent.change(screen.getByLabelText(/^New Password/i), { target: { value: 'WeakPass1' } });
        fireEvent.change(screen.getByLabelText(/Confirm New Password/i), { target: { value: 'WeakPass1' } });
        fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

        expect(await screen.findByText('Password must contain at least one special character')).toBeInTheDocument();
        expect(resetPasswordMock).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText(/^New Password/i), { target: { value: 'StrongPass@1' } });
        fireEvent.change(screen.getByLabelText(/Confirm New Password/i), { target: { value: 'StrongPass@1' } });
        fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

        expect(await screen.findByText('Password Updated!')).toBeInTheDocument();
        expect(resetPasswordMock).toHaveBeenCalledWith({
            email: 'customer@example.com',
            otp: '654321',
            newPassword: 'StrongPass@1',
            confirmPassword: 'StrongPass@1',
        });
    });
});
