import React, { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';

export type BadgeVariant = 'blue' | 'emerald' | 'amber' | 'purple' | 'slate' | 'danger';
export type BadgeSize = 'sm' | 'md' | 'lg';

export interface BadgeProps {
    children: ReactNode;
    variant?: BadgeVariant;
    size?: BadgeSize;
    icon?: LucideIcon | null;
    className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
    children,
    variant = 'blue',
    size = 'md',
    icon: Icon = null,
    className = '',
}) => {
    const variantStyles: Record<BadgeVariant, string> = {
        blue: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
        emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80',
        amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80',
        purple: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/80',
        slate: 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        danger: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/80',
    };

    const sizeStyles: Record<BadgeSize, string> = {
        sm: 'px-2 py-0.5 text-xs font-medium',
        md: 'px-2.5 py-1 text-xs font-semibold',
        lg: 'px-3.5 py-1.5 text-sm font-semibold',
    };

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border ${variantStyles[variant] || variantStyles.blue} ${sizeStyles[size]} ${className}`}
        >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            <span>{children}</span>
        </span>
    );
};
