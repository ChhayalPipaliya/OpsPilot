import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const TestComponent = () => {
    const { theme, resolvedTheme, toggleTheme, setTheme } = useTheme();
    return (
        <div>
            <span data-testid="theme-val">{theme}</span>
            <span data-testid="resolved-theme-val">{resolvedTheme}</span>
            <button onClick={toggleTheme}>Toggle</button>
            <button onClick={() => setTheme('dark')}>Set Dark</button>
            <button onClick={() => setTheme('light')}>Set Light</button>
            <ThemeToggle />
        </div>
    );
};

describe('Theme System', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.classList.remove('dark');
    });

    it('defaults to light theme and sets HTML classes accordingly', () => {
        render(
            <ThemeProvider defaultTheme="light">
                <TestComponent />
            </ThemeProvider>
        );

        expect(screen.getByTestId('theme-val').textContent).toBe('light');
        expect(screen.getByTestId('resolved-theme-val').textContent).toBe('light');
        expect(document.documentElement.classList.contains('dark')).toBe(false);
    });

    it('toggles from light to dark and persists to localStorage', () => {
        render(
            <ThemeProvider defaultTheme="light">
                <TestComponent />
            </ThemeProvider>
        );

        act(() => {
            fireEvent.click(screen.getByText('Toggle'));
        });

        expect(screen.getByTestId('theme-val').textContent).toBe('dark');
        expect(screen.getByTestId('resolved-theme-val').textContent).toBe('dark');
        expect(document.documentElement.classList.contains('dark')).toBe(true);
        expect(localStorage.getItem('opspilot_theme')).toBe('dark');
    });

    it('can set theme directly and ThemeToggle component handles click', () => {
        render(
            <ThemeProvider defaultTheme="light">
                <TestComponent />
            </ThemeProvider>
        );

        const themeToggleBtn = screen.getByRole('button', { name: /switch to dark mode/i });
        expect(themeToggleBtn).toBeInTheDocument();

        act(() => {
            fireEvent.click(themeToggleBtn);
        });

        expect(screen.getByTestId('theme-val').textContent).toBe('dark');
        expect(document.documentElement.classList.contains('dark')).toBe(true);

        const lightToggleBtn = screen.getByRole('button', { name: /switch to light mode/i });
        expect(lightToggleBtn).toBeInTheDocument();

        act(() => {
            fireEvent.click(lightToggleBtn);
        });

        expect(screen.getByTestId('theme-val').textContent).toBe('light');
        expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
});
