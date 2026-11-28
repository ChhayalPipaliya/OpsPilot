import { forwardRef, InputHTMLAttributes } from 'react';
import { LucideIcon } from 'lucide-react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    helperText?: string;
    icon?: LucideIcon | null;
    required?: boolean;
    className?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, helperText, icon: Icon, required = false, className = '', id, name, type = 'text', ...props }, ref) => {
        const inputId = id || name || `input-${Math.random().toString(36).substring(2, 9)}`;
        const errorId = error ? `${inputId}-error` : undefined;
        const helperId = helperText ? `${inputId}-helper` : undefined;

        return (
            <div className="w-full space-y-1.5 text-left">
                {label && (
                    <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 tracking-wide">
                        {label} {required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                )}
                <div className="relative rounded-xl shadow-xs">
                    {Icon && (
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                            <Icon className="w-4 h-4" />
                        </div>
                    )}
                    <input
                        ref={ref}
                        id={inputId}
                        name={name}
                        type={type}
                        required={required}
                        aria-invalid={!!error}
                        aria-describedby={errorId || helperId}
                        className={`
                            w-full rounded-xl bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500
                            border transition-colors duration-200 text-sm
                            focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600
                            disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-800
                            ${Icon ? 'pl-10' : 'pl-3.5'}
                            pr-3.5 py-2.5
                            ${error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'}
                            ${className}
                        `}
                        {...props}
                    />
                </div>
                {error && (
                    <p id={errorId} className="text-xs text-red-600 dark:text-red-400 mt-1 animate-fadeIn flex items-center gap-1">
                        <span>{error}</span>
                    </p>
                )}
                {!error && helperText && (
                    <p id={helperId} className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {helperText}
                    </p>
                )}
            </div>
        );
    }
);

Input.displayName = 'Input';
