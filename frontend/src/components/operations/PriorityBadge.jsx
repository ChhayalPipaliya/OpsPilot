import React from 'react';

const PRIORITY_CONFIG = {
    LOW: { label: 'Low', bg: 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
    MEDIUM: { label: 'Medium', bg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80' },
    HIGH: { label: 'High', bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80' },
    URGENT: { label: 'Urgent', bg: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/80 animate-pulse' },
};

export const PriorityBadge = ({ priority, className = '' }) => {
    const normPriority = (priority || '').toUpperCase();
    const config = PRIORITY_CONFIG[normPriority] || {
        label: priority || 'Medium',
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
    };

    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${config.bg} ${className}`}>
            {config.label}
        </span>
    );
};

export default PriorityBadge;
