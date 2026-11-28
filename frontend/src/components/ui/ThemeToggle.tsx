import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export type ThemeToggleSize = "sm" | "md" | "lg";

export interface ThemeToggleProps {
    className?: string;
    size?: ThemeToggleSize;
    showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
    className = "",
    size = "md",
    showLabel = false,
}) => {
    const { isDark, toggleTheme } = useTheme();

    const sizeClasses: Record<ThemeToggleSize, string> = {
        sm: "w-8 h-8",
        md: "w-9 h-9",
        lg: "w-10 h-10",
    };

    const iconSizes: Record<ThemeToggleSize, string> = {
        sm: "w-4 h-4",
        md: "w-4 h-4",
        lg: "w-5 h-5",
    };

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={`relative flex items-center justify-center rounded-xl border transition-all duration-200 cursor-pointer ${
                showLabel ? "px-3 py-1.5 gap-2" : sizeClasses[size] || "w-9 h-9"
            } ${
                isDark
                    ? "bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-amber-400 hover:text-amber-300 shadow-sm"
                    : "bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-xs"
            } ${className}`}
        >
            <div className="relative flex items-center justify-center">
                {isDark ? (
                    <Sun className={`${iconSizes[size] || "w-4 h-4"} transition-transform duration-300 rotate-0 hover:rotate-45 text-amber-400`} />
                ) : (
                    <Moon className={`${iconSizes[size] || "w-4 h-4"} transition-transform duration-300 -rotate-12 hover:rotate-0 text-slate-700`} />
                )}
            </div>
            {showLabel && (
                <span className={`text-xs font-semibold ${isDark ? "text-slate-200" : "text-slate-700 dark:text-slate-200"}`}>
                    {isDark ? "Light Mode" : "Dark Mode"}
                </span>
            )}
        </button>
    );
};

export default ThemeToggle;
