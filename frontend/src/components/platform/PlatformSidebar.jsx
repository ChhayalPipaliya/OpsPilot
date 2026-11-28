import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Building2, CreditCard, BarChart3, Shield, ClipboardList, Activity, Beaker, Settings, X, Cpu, Tag, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
    { label: 'Overview', to: '/platform', icon: LayoutDashboard, exact: true },
    { label: 'Organizations', to: '/platform/organizations', icon: Building2 },
    { label: 'Plans', to: '/platform/plans', icon: Tag },
    { label: 'Subscriptions', to: '/platform/subscriptions', icon: CreditCard },
    { label: 'Usage', to: '/platform/usage', icon: BarChart3 },
    { label: 'Entitlements', to: '/platform/entitlements', icon: Shield },
    { label: 'Business Types', to: '/platform/business-types', icon: Cpu },
    { label: 'Audit Logs', to: '/platform/audit-logs', icon: ClipboardList },
    { label: 'Platform Health', to: '/platform/health', icon: Activity },
    { label: 'Demo Workspaces', to: '/platform/demo', icon: Beaker },
    { label: 'Settings', to: '/platform/settings', icon: Settings },
];

const PlatformSidebar = ({ isOpen, onClose }) => {
    const { user } = useAuth();

    return (
        <>
            <aside className={`
                fixed top-0 left-0 h-full w-64 z-50 flex flex-col
                bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs
                transform transition-transform duration-300 ease-in-out
                ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            `}>
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
                    <div>
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-md shadow-violet-500/20">
                                <Shield className="w-4 h-4 text-white" />
                            </div>
                            <span className="font-bold text-slate-900 dark:text-white text-sm tracking-tight font-heading">OpsPilot</span>
                        </div>
                        <p className="text-[10px] text-violet-600 dark:text-violet-400 font-semibold uppercase tracking-widest mt-0.5 ml-0.5">Super Admin Console</p>
                    </div>
                    <button onClick={onClose} className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
                    {NAV_ITEMS.map((item) => (
                        <NavLink key={item.to} to={item.to} end={item.exact} onClick={onClose}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${isActive
                                    ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/80 font-semibold shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <item.icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'}`} />
                                    <span className="flex-1">{item.label}</span>
                                    {isActive && <ChevronRight className="w-3 h-3 text-violet-600 dark:text-violet-400" />}
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>
                <div className="px-4 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center shrink-0 shadow-xs">
                            <span className="text-white text-xs font-bold">
                                {user?.name?.charAt(0)?.toUpperCase() || 'A'}
                            </span>
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name || 'Super Admin'}</p>
                            <p className="text-[10px] text-violet-600 dark:text-violet-400 truncate font-mono font-medium">{user?.email}</p>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default PlatformSidebar;
