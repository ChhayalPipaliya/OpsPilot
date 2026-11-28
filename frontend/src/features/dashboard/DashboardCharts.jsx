import React from 'react';
import { BarChart3, PieChart, Award } from 'lucide-react';
import { PERMISSIONS, hasPermission } from '../../config/permissions';

export const DashboardCharts = ({ metrics, userRole }) => {
    const charts = metrics?.charts || {};
    const monthlyRevenue = charts.monthlyRevenue || [];
    const jobStatus = charts.jobStatus || [];
    const technicianPerformance = charts.technicianPerformance || [];
    const canViewFinancials = hasPermission(userRole || metrics?.role || 'OWNER', PERMISSIONS.DASHBOARD_FINANCIALS_VIEW);

    const maxRevenue = Math.max(...monthlyRevenue.map((m) => Number(m.revenue) || 0), 1);
    const totalStatusCount = jobStatus.reduce((sum, s) => sum + (Number(s.count) || 0), 0) || 1;

    return (
        <div className={`grid grid-cols-1 ${canViewFinancials ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
            {/* Monthly Revenue Chart (Financial-authorized roles only) */}
            {canViewFinancials && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-blue-600" />
                        6-Month Billing Trend
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Last 6 months</span>
                </div>
                {monthlyRevenue.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        No invoice revenue recorded yet
                    </div>
                ) : (
                    <div className="h-40 flex items-end gap-2 pt-4">
                        {monthlyRevenue.map((item) => {
                            const pct = Math.max(8, Math.round(((Number(item.revenue) || 0) / maxRevenue) * 100));
                            return (
                                <div key={item.month_label} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                        ₹{Math.round(Number(item.revenue) || 0).toLocaleString('en-IN')}
                                    </span>
                                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-md h-24 flex items-end overflow-hidden">
                                        <div
                                            className="w-full bg-blue-600 dark:bg-blue-500 rounded-t-md transition-all"
                                            style={{ height: `${pct}%` }}
                                        />
                                    </div>
                                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                        {item.month_label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            )}

            {/* Job Status Chart */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-indigo-600" />
                        Job Status Breakdown
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Live counts</span>
                </div>
                {jobStatus.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        No jobs found in selected range
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {jobStatus.slice(0, 6).map((row) => {
                            const pct = Math.round(((Number(row.count) || 0) / totalStatusCount) * 100);
                            return (
                                <div key={row.status} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                                            {String(row.status || '').replace(/_/g, ' ')}
                                        </span>
                                        <span className="font-mono text-slate-500 dark:text-slate-400">
                                            {row.count} ({pct}%)
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Technician Performance */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-emerald-600" />
                        Technician Performance
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Completed / Active</span>
                </div>
                {technicianPerformance.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        No active technicians assigned yet
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {technicianPerformance.map((tech) => (
                            <div key={tech.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{tech.name}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {tech.completed_jobs} completed · {tech.active_jobs} active
                                    </p>
                                </div>
                                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 shrink-0">
                                    {tech.avg_rating > 0 ? `${tech.avg_rating} ★` : `${tech.total_jobs} jobs`}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DashboardCharts;
