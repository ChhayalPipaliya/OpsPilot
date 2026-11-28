import React, { useState, useEffect } from 'react';
import { BarChart3, RefreshCw, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { platformService } from '../../../services/platformService';
import { Button, Alert } from '../../../components/ui';

export const PlatformUsage = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [plans, setPlans] = useState([]);
    const [planFilter, setPlanFilter] = useState('');
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    const fetchUsage = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getPlatformUsage({
                planKey: planFilter,
                page,
                limit,
            });
            const resData = res.data || {};
            setData(resData.organizations || []);
            setTotalCount(resData.total || 0);
            setTotalPages(resData.totalPages || 1);
        } catch (err) {
            setError(err.message || 'Failed to fetch platform usage data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        platformService.getPlans().then((res) => setPlans(res.data || [])).catch(() => { });
    }, []);

    useEffect(() => {
        fetchUsage();
    }, [planFilter, page]);

    const renderProgressBar = (label, current, limit, percent) => {
        const isUnlimited = limit === -1 || limit === null || limit === undefined;
        const p = Math.min(Math.round(percent || 0), 100);

        let color = 'bg-emerald-500';
        if (p >= 90) color = 'bg-rose-500';
        else if (p >= 75) color = 'bg-amber-500';

        return (
            <div className="space-y-1">
                <div className="flex justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{label}</span>
                    <span className="font-mono text-slate-800 dark:text-slate-100">
                        {current} / {isUnlimited ? '∞' : limit}
                        {!isUnlimited && <span className="text-gray-500 dark:text-slate-400 text-[10px] ml-1">({p}%)</span>}
                    </span>
                </div>
                {!isUnlimited ? (
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${p}%` }}/>
                    </div>
                ) : (
                    <div className="w-full bg-slate-100/40 dark:bg-slate-800/40 rounded-full h-1.5">
                        <div className="h-full bg-violet-500/30 rounded-full w-full" />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <BarChart3 className="w-6 h-6 text-violet-700 dark:text-violet-300" />Platform-wide Usage & Quotas
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Monitor resource consumption across tenants against configured plan tier allowances.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchUsage} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="flex items-center gap-3 bg-white/60 border border-slate-200 dark:border-slate-800 p-3 rounded-xl">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Filter by Plan:</span>
                <select value={planFilter} onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-500"
                >
                    <option value="">All Plans</option>
                    {plans.map((p) => (
                        <option key={p.key} value={p.key}>{p.name}</option>
                    ))}
                </select>
                {planFilter && (
                    <button onClick={() => { setPlanFilter(''); setPage(1); }} className="text-xs text-violet-700 dark:text-violet-300 hover:text-violet-700 ml-auto">Clear Filter</button>
                )}
            </div>
            {loading ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Aggregating platform usage metrics...
                </div>
            ) : data.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">No organization usage data found.</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data.map((item) => {
                        const usage = item.usage || {};
                        const limits = item.limits || {};
                        const percentages = item.percentages || {};
                        const isHighUsage = (percentages.technicians || 0) >= 90 || (percentages.jobs || 0) >= 90 || (percentages.customers || 0) >= 90;

                        return (
                            <div key={item.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-4">
                                <div className="flex items-start justify-between">
                                    <div className="min-w-0 flex-1">
                                        <Link to={`/platform/organizations/${item.id}`} className="font-semibold text-slate-900 dark:text-white hover:text-violet-700 transition-colors truncate block">
                                            {item.name}
                                        </Link>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-xs px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/70">
                                                {item.planName || item.planKey || 'Starter'}
                                            </span>
                                            <span className="text-[11px] text-gray-500 dark:text-slate-400 font-mono truncate">{item.slug}</span>
                                        </div>
                                    </div>
                                    {isHighUsage && (
                                        <span className="text-rose-700 dark:text-rose-300 p-1 bg-rose-50 dark:bg-rose-950/50 rounded border border-rose-200 dark:border-rose-800/70" title="High Quota Usage">
                                            <AlertCircle className="w-4 h-4" />
                                        </span>
                                    )}
                                </div>
                                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                                    {renderProgressBar('Technicians', usage.technicians || 0, limits.max_technicians, percentages.technicians)}
                                    {renderProgressBar('Jobs (This Month)', usage.jobsThisMonth || 0, limits.max_jobs_per_month, percentages.jobs)}
                                    {renderProgressBar('Customers', usage.customers || 0, limits.max_customers, percentages.customers)}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                    <span className="text-xs text-gray-500 dark:text-slate-400">Showing page {page} of {totalPages} ({totalCount} total organizations)</span>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} iconLeft={ChevronLeft}>Previous</Button>
                        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)} iconRight={ChevronRight}>Next</Button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlatformUsage;