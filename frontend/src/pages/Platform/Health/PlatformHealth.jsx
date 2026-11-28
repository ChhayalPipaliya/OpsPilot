import React, { useState, useEffect } from 'react';
import { Activity, Database, Server, RefreshCw, Cpu, Layers, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { platformService } from '../../../services/platformService';
import { Button, Alert } from '../../../components/ui';

export const PlatformHealth = () => {
    const [health, setHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [lastRefreshed, setLastRefreshed] = useState(null);

    const fetchHealth = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getHealth();
            setHealth(res.data || null);
            setLastRefreshed(new Date().toLocaleTimeString());
        } catch (err) {
            setError(err.message || 'Failed to fetch platform health metrics');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHealth();
        const timer = setInterval(fetchHealth, 30000);
        return () => clearInterval(timer);
    }, []);

    const formatUptime = (seconds = 0) => {
        const d = Math.floor(seconds / (3600 * 24));
        const h = Math.floor((seconds % (3600 * 24)) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return `${d > 0 ? `${d}d ` : ''}${h}h ${m}m ${s}s`;
    };

    const getStatusIndicator = (status) => {
        if (status === 'healthy') {
            return (
                <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"><CheckCircle2 className="w-4 h-4" /> Operational</span>
            );
        }
        if (status === 'warning' || status === 'unavailable') {
            return (
                <span className="flex items-center gap-1 text-amber-800 dark:text-amber-300 text-xs font-semibold"><AlertTriangle className="w-4 h-4" /> Degraded</span>
            );
        }
        return (
            <span className="flex items-center gap-1 text-rose-700 dark:text-rose-300 text-xs font-semibold"><XCircle className="w-4 h-4" /> Outage</span>
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Activity className="w-6 h-6 text-violet-700 dark:text-violet-300" />Platform Infrastructure & Health
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Real-time status of persistent storage, cache tier, BullMQ async workers, and payment gateways.</p>
                </div>
                <div className="flex items-center gap-3">
                    {lastRefreshed && (
                        <span className="text-xs text-gray-500 dark:text-slate-400">Last updated: {lastRefreshed}</span>
                    )}
                    <Button variant="outline" size="sm" onClick={fetchHealth} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
                </div>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {loading && !health ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Probing platform services...
                </div>
            ) : health ? (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 flex items-center justify-center text-blue-700 dark:text-blue-300">
                                    <Database className="w-5 h-5" />
                                </div>
                                {getStatusIndicator(health.database?.status)}
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">PostgreSQL Primary</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Relational tenant store</p>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-gray-500 dark:text-slate-400">Ping Latency:</span>
                                <span className="font-mono text-slate-700 dark:text-slate-200 font-medium">
                                    {health.database?.latencyMs !== undefined ? `${health.database.latencyMs} ms` : '—'}
                                </span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 flex items-center justify-center text-red-700 dark:text-red-300">
                                    <Server className="w-5 h-5" />
                                </div>
                                {getStatusIndicator(health.redis?.status)}
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Redis Cache & Queue</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Session, limits, and queues</p>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-gray-500 dark:text-slate-400">Ping Latency:</span>
                                <span className="font-mono text-slate-700 dark:text-slate-200 font-medium">
                                    {health.redis?.latencyMs !== undefined ? `${health.redis.latencyMs} ms` : '—'}
                                </span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                                    <Layers className="w-5 h-5" />
                                </div>
                                {health.provider?.configured ? (
                                    <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"><CheckCircle2 className="w-4 h-4" /> Ready</span>
                                ) : (
                                    <span className="flex items-center gap-1 text-amber-800 dark:text-amber-300 text-xs font-semibold"><AlertTriangle className="w-4 h-4" /> Unconfigured</span>
                                )}
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Billing Gateway</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Razorpay Subscriptions</p>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-gray-500 dark:text-slate-400">Environment Mode:</span>
                                <span className="font-mono uppercase text-violet-700 dark:text-violet-300 font-medium">{health.provider?.mode || 'TEST'}</span>
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="w-9 h-9 rounded-lg bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800/70 flex items-center justify-center text-violet-700 dark:text-violet-300">
                                    <Cpu className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{health.environment}</span>
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Node.js Engine</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Version {health.nodeVersion}</p>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-gray-500 dark:text-slate-400">RAM Allocation:</span>
                                <span className="font-mono text-slate-700 dark:text-slate-200 font-medium">{health.memoryUsageMb} MB</span>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <span className="text-xs text-slate-500 dark:text-slate-400">Application Process Uptime</span>
                            <div className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">{formatUptime(health.uptimeSeconds)}</div>
                        </div>
                        <div>
                            <span className="text-xs text-slate-500 dark:text-slate-400">Server System Time (UTC)</span>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100 font-mono mt-0.5">{new Date(health.timestamp).toUTCString()}</div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                        <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">BullMQ Worker Queue Pools</h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Background asynchronous pipelines for invoices, notifications, and subscription renewals.</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
                                <thead className="bg-slate-50/60 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Queue Identifier</th>
                                        <th className="px-4 py-3">Waiting</th>
                                        <th className="px-4 py-3">Active (In Flight)</th>
                                        <th className="px-4 py-3">Delayed</th>
                                        <th className="px-4 py-3">Failed</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                    {Object.keys(health.queues || {}).length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="text-center py-8 text-gray-500 dark:text-slate-400 text-xs">No active BullMQ queue telemetry recorded in Redis.</td>
                                        </tr>
                                    ) : (
                                        Object.entries(health.queues).map(([name, stats]) => {
                                            const failedCount = stats.failed || 0;
                                            return (
                                                <tr key={name} className="hover:bg-slate-100/40 dark:hover:bg-slate-800/50">
                                                    <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-white">{name}</td>
                                                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-200">{stats.waiting || 0}</td>
                                                    <td className="px-4 py-3 font-mono text-xs text-blue-700 dark:text-blue-300">{stats.active || 0}</td>
                                                    <td className="px-4 py-3 font-mono text-xs text-amber-800 dark:text-amber-300">{stats.delayed || 0}</td>
                                                    <td className="px-4 py-3 font-mono text-xs">
                                                        <span className={failedCount > 0 ? 'text-rose-700 font-bold' : 'text-gray-500'}>{failedCount}</span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${failedCount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700' }`}>
                                                            {failedCount > 0 ? 'Attention Needed' : 'Healthy'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
};

export default PlatformHealth;