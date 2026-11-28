import React, { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X, LucideIcon } from 'lucide-react';

export type AlertVariant = 'error' | 'warning' | 'success' | 'info';

export interface AlertProps {
    variant?: AlertVariant;
    type?: AlertVariant;
    title?: string;
    message?: string;
    children?: ReactNode;
    onClose?: () => void;
    className?: string;
}

interface AlertConfig {
    container: string;
    icon: LucideIcon;
    iconColor: string;
}

export const Alert: React.FC<AlertProps> = ({
    variant,
    type,
    title,
    message,
    children,
    onClose,
    className = '',
}) => {
    const alertVariant: AlertVariant = (variant || type || 'error') as AlertVariant;
    const configs: Record<AlertVariant, AlertConfig> = {
        error: {
            container: 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-200',
            icon: AlertCircle,
            iconColor: 'text-red-600 dark:text-red-400',
        },
        warning: {
            container: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200',
            icon: AlertTriangle,
            iconColor: 'text-amber-600 dark:text-amber-400',
        },
        success: {
            container: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200',
            icon: CheckCircle2,
            iconColor: 'text-emerald-600 dark:text-emerald-400',
        },
        info: {
            container: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200',
            icon: Info,
            iconColor: 'text-blue-600 dark:text-blue-400',
        },
    };

    const config = configs[alertVariant] || configs.error;
    const IconComponent = config.icon;
    const rawContent = children !== undefined && children !== null ? children : message;
    let displayMessage: ReactNode = rawContent;
    if (
        rawContent &&
        typeof rawContent === 'object' &&
        !React.isValidElement(rawContent) &&
        !Array.isArray(rawContent)
    ) {
        if (rawContent instanceof Error) {
            displayMessage = rawContent.message;
        } else if (typeof (rawContent as { message?: string }).message === 'string') {
            displayMessage = (rawContent as { message: string }).message;
        } else {
            try {
                displayMessage = JSON.stringify(rawContent);
            } catch {
                displayMessage = String(rawContent);
            }
        }
    }

    return (
        <div role="alert" className={`rounded-xl border p-4 text-sm flex items-start gap-3 relative animate-fadeIn shadow-xs ${config.container} ${className}`}>
            <IconComponent className={`w-5 h-5 shrink-0 mt-0.5 ${config.iconColor}`} />
            <div className="flex-1">
                {title && <h5 className="font-semibold text-slate-900 dark:text-white mb-0.5">{title}</h5>}
                <div className="text-xs leading-relaxed opacity-95">{displayMessage}</div>
            </div>
            {onClose && (
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none p-1 -mr-1 cursor-pointer" aria-label="Dismiss alert">
                    <X className="w-4 h-4" />
                </button>
            )}
        </div>
    );
};
