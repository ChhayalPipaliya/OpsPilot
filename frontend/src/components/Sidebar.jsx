import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Compass, LayoutDashboard, Wrench, ClipboardList, Users, SlidersHorizontal, LogOut, X, Building2, Receipt, TrendingUp, Radio, Sparkles, Bell, FileSpreadsheet, CreditCard, Lock, Package, Star, Wallet, MapPin, MessageSquare, MessageCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useEntitlements } from "../hooks/useEntitlements";
import { getBusinessDashboardConfig } from "../config/businessDashboards";

class SidebarErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError() {
        return { hasError: true };
    }
    componentDidCatch(error, info) {
        console.error("Sidebar item render error caught:", error, info);
    }
    render() {
        if (this.state.hasError) {
            return this.props.fallback || null;
        }
        return this.props.children;
    }
}

export const Sidebar = ({ mobileOpen, setMobileOpen }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, organization, logout } = useAuth();
    const { planKey, planName, hasFeature } = useEntitlements();

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login");
        } catch (e) {
            console.error("Logout failed:", e);
        }
    };

    const isOwner = user?.role === "OWNER";
    const isAdmin = ["OWNER", "ADMIN"].includes(user?.role);
    const isDispatcher = user?.role === "DISPATCHER";
    const isAccountant = user?.role === "ACCOUNTANT";
    const canManageExpenses = isAdmin || isAccountant;
    const canViewReconciliation = isOwner || isAdmin || isAccountant;
    const canViewInvoices = isOwner || isAdmin || isAccountant;
    const canViewQuotations = isOwner || isAdmin || isAccountant;

    const safeHasFeature = (featureKey) => {
        try {
            return typeof hasFeature === "function" ? hasFeature(featureKey) : true;
        } catch (e) {
            console.warn(`Feature check error for ${featureKey}:`, e);
            return true;
        }
    };

    const navItems = [
        { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { label: "Jobs & Dispatch", href: "/jobs", icon: Wrench },
        { label: "Service Requests", href: "/service-requests", icon: ClipboardList },
        ...(canViewQuotations
            ? [{ label: "Quotations & Estimates", href: "/quotations", icon: FileSpreadsheet }]
            : []),
        { label: "Customers", href: "/customers", icon: Users },
        ...(isAdmin
            ? [
                {
                    label: "Inventory & Stock",
                    href: "/inventory",
                    icon: Package,
                    locked: !safeHasFeature("inventory_enabled"),
                },
            ]
            : []),
        ...(canManageExpenses
            ? [
                {
                    label: "Expense Claims",
                    href: "/expenses",
                    icon: Wallet,
                    locked: !safeHasFeature("expenses_enabled"),
                },
            ]
            : []),
        ...(isAdmin
            ? [
                {
                    label: "Ratings & Reviews",
                    href: "/reviews",
                    icon: Star,
                    locked: !safeHasFeature("ratings_enabled"),
                },
            ]
            : []),
        ...(canViewInvoices
            ? [{ label: "Invoices & Billing", href: "/invoices", icon: Receipt }]
            : []),
        ...(canViewReconciliation
            ? [{ label: "Reconciliation", href: "/reconciliation", icon: TrendingUp }]
            : []),
        ...(isAdmin
            ? [{ label: "Delivery Logs", href: "/notifications/logs", icon: Radio }]
            : []),
        ...(!isAccountant
            ? [{ label: "WhatsApp Inbox", href: "/whatsapp/inbox", icon: MessageSquare }]
            : []),
    ];

    const configItems = isDispatcher
        ? []
        : [
            { label: "Service Coverage", href: "/settings/service-area", icon: MapPin },
            ...(isOwner
                ? [{ label: "Subscription & Plans", href: "/settings/subscription", icon: CreditCard, highlight: true }]
                : []),
            ...(isAdmin
                ? [{ label: "Automations & Rules", href: "/settings/automations", icon: Sparkles, locked: !safeHasFeature("automation") }]
                : []),
            ...(isAdmin
                ? [{ label: "Notification Settings", href: "/settings/notifications", icon: Bell }]
                : []),
            ...(isAdmin
                ? [{ label: "WhatsApp Bot", href: "/settings/whatsapp", icon: MessageCircle }]
                : []),
            ...(isOwner
                ? [{ label: "Workspace Settings", href: "/onboarding", icon: SlidersHorizontal }]
                : []),
        ];

    const isActive = (href) => {
        if (href === "/dashboard") {
            return location.pathname === "/dashboard";
        }
        return (
            location.pathname === href || location.pathname.startsWith(`${href}/`)
        );
    };

    const userInitial = (user?.fullName || user?.name || user?.email || "U")[0].toUpperCase();
    const tradeName = organization?.businessTypeName || (typeof organization?.businessType === "string" ? organization.businessType.replace("_", " ").toUpperCase() : organization?.businessType?.name || "Field Operations");
    const businessConfig = getBusinessDashboardConfig(organization?.businessType);
    const businessModules = (businessConfig?.sidebarModules || [])
        .filter((mod) => !mod.adminOnly || isAdmin)
        .map((mod) => ({
            ...mod,
            locked: mod.feature ? !safeHasFeature(mod.feature) : false,
        }));

    const sidebarContent = (
        <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 select-none shadow-xs">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Link to="/dashboard" onClick={() => setMobileOpen?.(false)} className="flex items-center gap-3 group">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 p-0.5 shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
                        <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[10px] flex items-center justify-center">
                            <Compass className="w-5 h-5 text-blue-600 transform -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                        </div>
                    </div>
                    <div className="flex flex-col text-left">
                        <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white font-heading">Ops<span className="text-blue-600">Pilot</span></span>
                            <span className="text-[9px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80">SaaS</span>
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 -mt-0.5 tracking-tight font-medium">Command Dispatch</span>
                    </div>
                </Link>
                {mobileOpen && (
                    <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 lg:hidden cursor-pointer" aria-label="Close sidebar">
                        <X className="w-5 h-5" />
                    </button>
                )}
            </div>
            <div className="px-3 pt-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-left">
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate [140px]">{organization?.name || "My Organization"}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-1.5 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />Live
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-400 font-medium">
                            <Building2 className="w-3 h-3 text-blue-600 shrink-0" />
                            <span className="truncate">{tradeName}</span>
                        </div>
                        {isOwner ? (
                            <Link to="/settings/subscription" onClick={() => setMobileOpen?.(false)} title="Manage Subscription"
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 dark:text-violet-300 hover:text-violet-800 bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800/80 px-2 py-0.5 rounded-full transition-colors"
                            >
                                {planName} →
                            </Link>
                        ) : (
                            <span className="inline-flex items-center text-[10px] font-bold text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800/80 px-2 py-0.5 rounded-full">
                                {planName}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
                <SidebarErrorBoundary fallback={<div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">Navigation error</div>}>
                    <div className="space-y-1">
                        <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">Operations</div>
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const active = isActive(item.href);
                            return (
                                <Link key={item.href} to={item.href} onClick={() => setMobileOpen?.(false)}
                                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${active
                                        ? "bg-blue-50 dark:bg-blue-600/15 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 font-semibold shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent"
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <Icon
                                            className={`w-4 h-4 ${active
                                                ? "text-blue-600"
                                                : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                                            }`}
                                        />
                                        <span>{item.label}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {item.locked && (
                                            <span className="p-0.5 rounded text-amber-500" title="Upgrade Plan to Unlock"><Lock className="w-3.5 h-3.5" /></span>
                                        )}
                                        {active && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                        )}
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </SidebarErrorBoundary>
                {businessModules.length > 0 && (
                    <div className="space-y-1">
                        <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
                            {businessConfig.name} Modules
                        </div>
                        {businessModules.map((item) => {
                            const Icon = item.icon;
                            const active = isActive(item.href);
                            return (
                                <Link key={`${item.label}-${item.href}`} to={item.href} onClick={() => setMobileOpen?.(false)}
                                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${active
                                        ? "bg-blue-50 dark:bg-blue-600/15 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 font-semibold shadow-xs"
                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent"
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <Icon className={`w-4 h-4 ${active ? "text-blue-600" : "text-slate-400 dark:text-slate-500"}`} />
                                        <span>{item.label}</span>
                                    </div>
                                    {item.locked && (
                                        <span className="p-0.5 rounded text-amber-500" title="Upgrade Plan to Unlock"><Lock className="w-3.5 h-3.5" /></span>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                )}
                {configItems.length > 0 && (
                <div className="space-y-1">
                    <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">Management</div>
                    {configItems.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                            <Link key={item.href} to={item.href} onClick={() => setMobileOpen?.(false)}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${active
                                    ? "bg-blue-50 dark:bg-blue-600/15 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 font-semibold shadow-xs"
                                    : item.highlight
                                    ? "text-violet-700 dark:text-violet-400 hover:text-violet-900 dark:hover:text-violet-200 hover:bg-violet-50 dark:hover:bg-violet-950/40 border border-violet-200/60 dark:border-violet-800/40"
                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent"
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <Icon
                                        className={`w-4 h-4 ${active
                                            ? "text-blue-600"
                                            : item.highlight
                                            ? "text-violet-600"
                                            : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                                        }`}
                                    />
                                    <span>{item.label}</span>
                                </div>
                                {item.locked && (
                                    <span className="p-0.5 rounded text-amber-500" title="Requires Plan Upgrade"><Lock className="w-3.5 h-3.5" /></span>
                                )}
                                {active && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                )}
                            </Link>
                        );
                    })}
                </div>
                )}
            </div>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shadow-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm">{userInitial}</div>
                        <div className="flex flex-col text-left min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.fullName || user?.name || user?.email || "User"}</span>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold truncate">
                                    {user?.role === "OWNER" ? "👑 Business Owner" : user?.role === "ADMIN" ? "🛡️ Administrator" : user?.role === "DISPATCHER" ? "🎧 Dispatcher" : user?.role ? user.role.toLowerCase() : "Operator"}
                                </span>
                            </div>
                        </div>
                    </div>
                    <button type="button" onClick={handleLogout} title="Sign out of workspace"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900 border border-transparent transition-all cursor-pointer shrink-0"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
    return (
        <>
            <aside className="hidden lg:block w-64 h-screen fixed top-0 left-0 shrink-0 z-30">{sidebarContent}</aside>
            {mobileOpen && (
                <div className="fixed inset-0 bg-slate-900/40 dark:bg-black/70 backdrop-blur-xs z-40 lg:hidden transition-opacity" onClick={() => setMobileOpen(false)}/>
            )}
            <div className={`fixed inset-y-0 left-0 w-72 z-50 lg:hidden transform transition-transform duration-300 ease-in-out ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>{sidebarContent}</div>
        </>
    );
};

export default Sidebar;
