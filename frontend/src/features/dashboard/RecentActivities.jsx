import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight } from 'lucide-react';
import { StatusBadge } from '../../components/operations';

export const RecentActivities = ({ activities = [] }) => {
    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-600" />
                    Recent Operations Activity
                </h3>
                <Link to="/jobs" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
                    View all <ArrowRight className="w-3 h-3" />
                </Link>
            </div>
            {activities.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    No recent job activity for this organization.
                </div>
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activities.map((item) => (
                        <Link
                            key={item.id}
                            to={`/jobs/${item.id}`}
                            className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded-lg transition-colors"
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                    <span className="font-mono text-blue-600 dark:text-blue-400 mr-1.5">{item.reference}</span>
                                    {item.title}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    Customer: {item.customer_name} {item.technician_name ? `· Tech: ${item.technician_name}` : '· Unassigned'}
                                </p>
                            </div>
                            <StatusBadge status={item.status} />
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RecentActivities;
