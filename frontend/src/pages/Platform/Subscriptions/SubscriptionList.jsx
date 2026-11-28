import React, { useState, useEffect } from 'react';
import { CreditCard, Filter, RefreshCw, ChevronLeft, ChevronRight, Clock, CheckCircle, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { platformService } from '../../../services/platformService';
import { Button, Alert } from '../../../components/ui';

export const SubscriptionList = () => {
    const [subscriptions, setSubscriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [plans, setPlans] = useState([]);
    const [statusFilter, setStatusFilter] = useState('');
    const [planFilter, setPlanFilter] = useState('');
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    const fetchSubscriptions = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getSubscriptions({
                status: statusFilter,
                planId: planFilter,
                page,
                limit,
            });
            const data = res.data || {};
            setSubscriptions(data.subscriptions || []);
            setTotalCount(data.total || 0);
            setTotalPages(data.totalPages || 1);
        } catch (err) {
            setError(err.message || 'Failed to fetch subscriptions');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        platformService.getPlans().then((res) => setPlans(res.data || [])).catch(() => { });
    }, []);

    useEffect(() => {
        fetchSubscriptions();
    }, [statusFilter, planFilter, page]);

    const getStatusBadge = (status) => {
        switch (status) {
            case 'ACTIVE':
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"><CheckCircle className="w-3 h-3" /> Active</span>;
            case 'TRIALING':
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70"><Clock className="w-3 h-3" /> Trialing</span>;
            case 'PAST_DUE':
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70"><AlertTriangle className="w-3 h-3" /> Past Due</span>;
            case 'CANCELLED':
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70"><XCircle className="w-3 h-3" /> Cancelled</span>;
            case 'EXPIRED':
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700"><XCircle className="w-3 h-3" /> Expired</span>;
            default:
                return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">{status}</span>;
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <CreditCard className="w-6 h-6 text-violet-700 dark:text-violet-300" />Subscriptions
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Real-time multi-tenant subscription ledger, lifecycle phases, and recurring payment states.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchSubscriptions} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="flex flex-wrap items-center gap-3 bg-white/60 border border-slate-200 dark:border-slate-800 p-3 rounded-xl">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Filter className="w-4 h-4 text-violet-700 dark:text-violet-300" />Filter:
                </div>
                <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-500"
                >
                    <option value="">All Statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="TRIALING">Trialing</option>
                    <option value="PAST_DUE">Past Due</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="EXPIRED">Expired</option>
                </select>
                <select value={planFilter} onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-500"
                >
                    <option value="">All Plans</option>
                    {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
                {(statusFilter || planFilter) && (
                    <button onClick={() => { setStatusFilter(''); setPlanFilter(''); setPage(1); }} className="text-xs text-violet-700 dark:text-violet-300 hover:text-violet-700 ml-auto">Clear Filters</button>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
                        <thead className="bg-slate-50/60 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 tracking-wider">
                            <tr>
                                <th className="px-4 py-4">Organization</th>
                                <th className="px-4 py-4">Plan & Tier</th>
                                <th className="px-4 py-4">Status</th>
                                <th className="px-4 py-4">Provider Ref</th>
                                <th className="px-4 py-4">Period / Trial End</th>
                                <th className="px-4 py-4 text-right">View</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-8 text-gray-500 dark:text-slate-400">
                                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading subscriptions...
                                    </td>
                                </tr>
                            ) : subscriptions.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-8 text-gray-500 dark:text-slate-400">No subscriptions matching the filter criteria.</td>
                                </tr>
                            ) : (
                                subscriptions.map((sub) => {
                                    const endDate = sub.trialEndAt || sub.trial_end_at || sub.currentPeriodEnd || sub.current_period_end;
                                    const isTrial = sub.status === 'TRIALING';
                                    return (
                                        <tr key={sub.id} className="hover:bg-slate-100/40 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="px-4 py-4">
                                                <Link to={`/platform/organizations/${sub.organizationId || sub.organization_id}`} className="font-medium text-slate-900 dark:text-white hover:text-violet-700 transition-colors">
                                                    {sub.organizationName || sub.organization_name || 'Organization'}
                                                </Link>
                                                <div className="text-xs text-gray-500 dark:text-slate-400 font-mono">{sub.organizationSlug || sub.organization_slug}</div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="text-slate-900 dark:text-white font-medium">{sub.planName || sub.plan_name || 'Plan'}</div>
                                                <div className="text-xs text-gray-500 dark:text-slate-400 capitalize">{sub.billingInterval || sub.billing_interval || 'monthly'}</div>
                                            </td>
                                            <td className="px-4 py-4">{getStatusBadge(sub.status)}</td>
                                            <td className="px-4 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                                                {sub.providerSubscriptionId || sub.provider_subscription_id || (
                                                    <span className="text-gray-600 dark:text-slate-300">Manual / Trial</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-xs">
                                                {endDate ? (
                                                    <div>
                                                        <div className="text-slate-700 dark:text-slate-200">{new Date(endDate).toLocaleDateString()}</div>
                                                        <div className="text-gray-500 dark:text-slate-400 text-[11px]">{isTrial ? 'Trial expires' : 'Renews / Ends'}</div>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-600 dark:text-slate-300">N/A</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <Link to={`/platform/organizations/${sub.organizationId || sub.organization_id}`} className="inline-flex items-center text-xs text-violet-700 dark:text-violet-300 hover:text-violet-700 font-medium">
                                                    Details <ArrowRight className="w-3.5 h-3.5 ml-1" />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40">
                        <span className="text-xs text-gray-500 dark:text-slate-400">Showing page {page} of {totalPages} ({totalCount} total)</span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} iconLeft={ChevronLeft}>Previous</Button>
                            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)} iconRight={ChevronRight}>Next</Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SubscriptionList;