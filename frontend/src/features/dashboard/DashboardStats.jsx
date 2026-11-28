import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Wrench, Clock, CheckCircle2, Calendar, DollarSign, CreditCard, UserCheck, ArrowUpRight, AlertTriangle, FileSpreadsheet, ClipboardList } from 'lucide-react';
import { PERMISSIONS, hasPermission } from '../../config/permissions';

const TONE_MAP = {
    sky: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
    amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    blue: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
    indigo: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
    violet: 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800/70',
    cyan: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/70',
    rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
    purple: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/70',
};

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export const DashboardStats = ({ metrics, businessConfig, userRole }) => {
    const common = metrics?.commonMetrics || metrics || {};
    const dispatch = metrics?.dispatchMetrics || {};
    const biz = metrics?.businessMetrics || {};
    const role = (userRole || metrics?.role || 'OWNER').toUpperCase();
    const canViewFinancials = hasPermission(role, PERMISSIONS.DASHBOARD_FINANCIALS_VIEW);

    const commonCards =
        role === 'DISPATCHER'
            ? [
                { label: 'Unassigned Jobs', value: dispatch.unassignedJobs ?? 0, icon: ClipboardList, href: '/jobs', tone: 'amber' },
                { label: "Today's Jobs", value: common.todayJobs ?? 0, icon: Calendar, href: '/jobs', tone: 'sky' },
                { label: 'In Progress Jobs', value: dispatch.inProgressJobs ?? common.activeJobs ?? 0, icon: Wrench, href: '/jobs', tone: 'blue' },
                { label: 'Delayed Jobs', value: dispatch.delayedJobs ?? 0, icon: AlertTriangle, href: '/jobs', tone: 'rose' },
                { label: 'Completed Jobs', value: common.completedJobs ?? common.completedToday ?? 0, icon: CheckCircle2, href: '/jobs', tone: 'emerald' },
                { label: 'Available Techs', value: dispatch.availableTechnicians ?? common.activeTechnicians ?? 0, icon: UserCheck, href: '/jobs', tone: 'indigo' },
                { label: 'Open Requests', value: common.openRequests ?? 0, icon: Clock, href: '/service-requests', tone: 'violet' },
                { label: 'Active Technicians', value: common.activeTechnicians ?? 0, icon: Users, href: '/jobs', tone: 'cyan' },
            ]
            : canViewFinancials
            ? [
                { label: 'Total Customers', value: common.totalCustomers ?? 0, icon: Users, href: '/customers', tone: 'blue' },
                { label: 'Total Jobs', value: common.totalJobs ?? 0, icon: Wrench, href: '/jobs', tone: 'indigo' },
                { label: 'Pending Jobs', value: common.pendingJobs ?? common.activeJobs ?? 0, icon: Clock, href: '/jobs', tone: 'amber' },
                { label: 'Completed Jobs', value: common.completedJobs ?? common.completedToday ?? 0, icon: CheckCircle2, href: '/jobs', tone: 'emerald' },
                { label: "Today's Jobs", value: common.todayJobs ?? 0, icon: Calendar, href: '/jobs', tone: 'sky' },
                { label: 'Total Revenue', value: formatINR(common.totalRevenue ?? 0), icon: DollarSign, href: '/invoices', tone: 'emerald' },
                { label: 'Pending Payments', value: formatINR(common.pendingPayments ?? 0), icon: CreditCard, href: '/invoices', tone: 'rose' },
                { label: 'Active Technicians', value: common.activeTechnicians ?? 0, icon: UserCheck, href: '/jobs', tone: 'violet' },
            ]
            : [
                { label: 'Total Customers', value: common.totalCustomers ?? 0, icon: Users, href: '/customers', tone: 'blue' },
                { label: 'Total Jobs', value: common.totalJobs ?? 0, icon: Wrench, href: '/jobs', tone: 'indigo' },
                { label: 'Pending Jobs', value: common.pendingJobs ?? common.activeJobs ?? 0, icon: Clock, href: '/jobs', tone: 'amber' },
                { label: 'Completed Jobs', value: common.completedJobs ?? common.completedToday ?? 0, icon: CheckCircle2, href: '/jobs', tone: 'emerald' },
                { label: "Today's Operations", value: common.todayJobs ?? 0, icon: Calendar, href: '/jobs', tone: 'sky' },
                { label: 'Pending Quotations', value: biz.pendingQuotations ?? 0, icon: FileSpreadsheet, href: '/quotations', tone: 'violet' },
                { label: 'Open Requests', value: common.openRequests ?? 0, icon: ClipboardList, href: '/service-requests', tone: 'rose' },
                { label: 'Active Technicians', value: common.activeTechnicians ?? 0, icon: UserCheck, href: '/jobs', tone: 'cyan' },
            ];

    const widgets = businessConfig?.widgets || [];

    return (
        <div className="space-y-4">
            {/* Common KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {commonCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <Link
                            key={card.label}
                            to={card.href}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 rounded-xl p-3 transition-colors group"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${TONE_MAP[card.tone]}`}>
                                    <Icon className="w-3.5 h-3.5" />
                                </div>
                                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                            </div>
                            <p className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                                {card.value}
                            </p>
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {card.label}
                            </p>
                        </Link>
                    );
                })}
            </div>

            {/* Business-Specific 6 Widgets */}
            {widgets.length > 0 && (
                <div>
                    <div className="flex items-center justify-between mb-2.5">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {businessConfig?.name} Operations Widgets
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {widgets.map((widget) => {
                            const Icon = widget.icon;
                            const value = typeof widget.getValue === 'function' ? widget.getValue(metrics) : 0;
                            const subtitle = typeof widget.subtitle === 'function' ? widget.subtitle(metrics) : widget.subtitle;
                            return (
                                <Link
                                    key={widget.id}
                                    to={widget.href || '/jobs'}
                                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl p-4 flex items-center gap-3.5 transition-colors group shadow-2xs"
                                >
                                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${TONE_MAP[widget.tone] || TONE_MAP.blue}`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                                                {widget.label}
                                            </span>
                                            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
                                        </div>
                                        <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                                            {value}
                                        </p>
                                        {subtitle && (
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                {subtitle}
                                            </p>
                                        )}
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default DashboardStats;
