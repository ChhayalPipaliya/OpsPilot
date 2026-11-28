import React, { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'default' | 'glass' | 'glow' | 'subtle';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
    children?: ReactNode;
    className?: string;
    variant?: CardVariant;
    hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
    children,
    className = '',
    variant = 'default',
    hoverable = false,
    onClick,
    ...props
}) => {
    const baseStyles = 'rounded-2xl transition-all duration-200 border';

    const variantStyles: Record<CardVariant, string> = {
        default: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-sm shadow-slate-200/50 dark:shadow-none',
        glass: 'glass-panel text-slate-800 dark:text-slate-100',
        glow: 'glass-panel-glow text-slate-800 dark:text-slate-100',
        subtle: 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300',
    };

    const hoverStyles = hoverable ? 'hover:border-blue-500/50 hover:-translate-y-0.5 hover:shadow-md hover:shadow-blue-500/10 cursor-pointer' : '';

    return (
        <div onClick={onClick} className={`${baseStyles} ${variantStyles[variant] || variantStyles.default} ${hoverStyles} ${className}`} {...props}>
            {children}
        </div>
    );
};

export interface CardSectionProps extends HTMLAttributes<HTMLDivElement> {
    children?: ReactNode;
    className?: string;
}

export const CardHeader: React.FC<CardSectionProps> = ({ children, className = '', ...props }) => (
    <div className={`p-6 pb-3 ${className}`} {...props}>
        {children}
    </div>
);

export const CardContent: React.FC<CardSectionProps> = ({ children, className = '', ...props }) => (
    <div className={`p-6 pt-0 ${className}`} {...props}>
        {children}
    </div>
);

export const CardFooter: React.FC<CardSectionProps> = ({ children, className = '', ...props }) => (
    <div className={`p-6 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between ${className}`} {...props}>
        {children}
    </div>
);
