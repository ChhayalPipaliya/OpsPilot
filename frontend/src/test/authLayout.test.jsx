import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { ThemeProvider } from '../context/ThemeContext';

const renderWithProviders = (initialPath) => {
    return render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[initialPath]}>
                <Routes>
                    <Route element={<AuthLayout />}>
                        <Route path="/login" element={<div>Login Page</div>} />
                        <Route path="/register" element={<div>Register Page</div>} />
                        <Route path="/forgot-password" element={<div>Forgot Password Page</div>} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
};

describe('AuthLayout Dynamic Side Content', () => {
    afterEach(() => {
        cleanup();
    });

    it('renders login specific side content at /login', () => {
        renderWithProviders('/login');

        expect(screen.getByText('Built for Modern Field Service Companies')).toBeInTheDocument();
        expect(screen.getByText('Scale your service operations without the chaos.')).toBeInTheDocument();
        expect(screen.getByText('Configurable Multi-Trade SaaS')).toBeInTheDocument();
        expect(screen.getByText('Digital Service Proof & OTP')).toBeInTheDocument();
        expect(screen.getByText('Automated AMC & Repeat Revenue')).toBeInTheDocument();
    });

    it('renders registration specific side content at /register', () => {
        renderWithProviders('/register');

        expect(screen.getByText('Start Your 14-Day Free Trial')).toBeInTheDocument();
        expect(screen.getByText('Launch your service operations in minutes.')).toBeInTheDocument();
        expect(screen.getByText('Instant 2-Minute Onboarding')).toBeInTheDocument();
        expect(screen.getByText('Multi-Role Team Collaboration')).toBeInTheDocument();
        expect(screen.getByText('No Credit Card Required')).toBeInTheDocument();
        expect(screen.getByText('Zero Setup Fee • Instant Activation')).toBeInTheDocument();
    });

    it('renders security/recovery specific side content at /forgot-password', () => {
        renderWithProviders('/forgot-password');

        expect(screen.getByText('Enterprise Security & Access Recovery')).toBeInTheDocument();
        expect(screen.getByText('Fast & secure account access recovery.')).toBeInTheDocument();
        expect(screen.getByText('Encrypted Verification Code')).toBeInTheDocument();
        expect(screen.getByText('Tenant & Customer Protection')).toBeInTheDocument();
        expect(screen.getByText('Zero Downtime Restoration')).toBeInTheDocument();
    });
});
