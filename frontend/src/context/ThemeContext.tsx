import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import { Theme } from "../types";

export interface ThemeContextType {
    theme: Theme;
    resolvedTheme: "light" | "dark";
    isDark: boolean;
    setTheme: (newThemeOrFn: Theme | ((prev: Theme) => Theme)) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

const THEME_STORAGE_KEY = "opspilot_theme";

interface ThemeProviderProps {
    children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
    const [theme, setThemeState] = useState<Theme>(() => {
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            if (saved === "dark" || saved === "light" || saved === "system") {
                return saved;
            }
        } catch {
            // ignore localStorage error
        }
        return "light";
    });

    const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
        if (typeof window !== "undefined" && window.matchMedia) {
            return window.matchMedia("(prefers-color-scheme: dark)").matches;
        }
        return false;
    });

    // Listen to OS system color-scheme changes
    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

        const handleChange = (e: MediaQueryListEvent) => {
            setSystemPrefersDark(e.matches);
        };

        mediaQuery.addEventListener("change", handleChange);
        return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    const resolvedTheme: "light" | "dark" = useMemo(() => {
        if (theme === "system") {
            return systemPrefersDark ? "dark" : "light";
        }
        return theme;
    }, [theme, systemPrefersDark]);

    const isDark = resolvedTheme === "dark";

    // Synchronize HTML element class and color-scheme property
    useEffect(() => {
        const root = document.documentElement;
        if (isDark) {
            root.classList.add("dark");
            root.classList.remove("light");
            root.style.colorScheme = "dark";
        } else {
            root.classList.remove("dark");
            root.classList.add("light");
            root.style.colorScheme = "light";
        }
    }, [isDark]);

    const setTheme = useCallback((newThemeOrFn: Theme | ((prev: Theme) => Theme)) => {
        setThemeState((prev) => {
            const nextTheme = typeof newThemeOrFn === "function" ? newThemeOrFn(prev) : newThemeOrFn;
            if (nextTheme !== "light" && nextTheme !== "dark" && nextTheme !== "system") {
                return prev;
            }
            try {
                localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
            } catch {
                // ignore storage errors
            }
            return nextTheme;
        });
    }, []);

    const toggleTheme = useCallback(() => {
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    }, [setTheme]);

    const value = useMemo(
        () => ({
            theme,
            resolvedTheme,
            isDark,
            setTheme,
            toggleTheme,
        }),
        [theme, resolvedTheme, isDark, setTheme, toggleTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }
    return context;
};

export default ThemeContext;
