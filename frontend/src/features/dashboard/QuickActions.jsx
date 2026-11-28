import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Zap } from 'lucide-react';

export const QuickActions = ({ businessConfig, userRole }) => {
    const isAdmin = ['OWNER', 'ADMIN'].includes((userRole || '').toUpperCase());
    const actions = (businessConfig?.quickActions || []).filter((a) => !a.adminOnly || isAdmin);

    if (actions.length === 0) return null;

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-amber-500" />
                {businessConfig?.name} Quick Actions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {actions.map((action) => (
                    <Link
                        key={action.label}
                        to={action.href}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors group"
                    >
                        <span className="truncate">{action.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
                    </Link>
                ))}
            </div>
        </div>
    );
};

export default QuickActions;
