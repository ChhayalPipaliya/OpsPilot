import React from 'react';
import { RefreshCw, Calendar } from 'lucide-react';

const RANGE_OPTIONS = [
    { value: '7d', label: '7D' },
    { value: '30d', label: '30D' },
    { value: '90d', label: '90D' },
    { value: 'all', label: 'All' },
];

export const DashboardHeader = ({
    businessConfig,
    organization,
    metrics,
    userRole,
    range,
    onRangeChange,
    onRefresh,
    refreshing,
    lastRefreshed,
}) => {
    const TradeIcon = businessConfig?.icon;
    const orgName = metrics?.organizationName || organization?.name || 'OpsPilot Workspace';
    const tradeName = metrics?.businessTypeName || organization?.businessTypeName || businessConfig?.name || 'Field Operations';
    const normalizedRole = (userRole || metrics?.role || 'OWNER').toUpperCase();

    return (
        <div
            className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r ${
                businessConfig?.headerGradient || 'from-blue-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40'
            } p-4 sm:p-5 shadow-xs`}
        >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                    {TradeIcon && (
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${businessConfig?.badgeClass}`}>
                            <TradeIcon className="w-5 h-5" />
                        </div>
                    )}
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${businessConfig?.badgeClass}`}>
                                {tradeName} Dashboard
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                                {normalizedRole}
                            </span>
                            {lastRefreshed && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                    Updated {lastRefreshed}
                                </span>
                            )}
                        </div>
                        <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1 truncate">
                            {orgName}
                        </h1>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {businessConfig?.tagline}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5" />
                        {RANGE_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => onRangeChange?.(opt.value)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                    range === opt.value
                                        ? 'bg-blue-600 text-white shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DashboardHeader;
