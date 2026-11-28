import React, { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, PlusCircle, Activity } from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { NotificationBell } from "../components/notifications/NotificationBell";

export const AppLayout: React.FC = () => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const { user, organization } = useAuth();

    const getPageTitle = (): string => {
        const path = location.pathname;
        if (path === "/dashboard/owner") return "Business Executive Overview";
        if (path === "/dashboard/admin") return "Operations & Fleet Management";
        if (path === "/dashboard/dispatcher") return "Live Dispatch & Queue Console";
        if (path === "/dashboard") {
            const role = (user?.role || "").toUpperCase();
            if (role === "OWNER") return "Business Executive Overview";
            if (role === "ADMIN") return "Operations & Fleet Management";
            if (role === "DISPATCHER") return "Live Dispatch & Queue Console";
            return "Operations Command Center";
        }
        if (path.startsWith("/customers")) return "Customer Directory";
        if (path.startsWith("/jobs")) return "Jobs & Dispatch Control";
        if (path.startsWith("/service-requests")) return "Service Requests";
        if (path.startsWith("/quotations")) return "Estimates & Commercial Proposals";
        if (path.startsWith("/onboarding")) return "Onboarding & Workspace Settings";
        return "Field Operations";
    };

    const getRoleBadge = (role?: string) => {
        switch ((role || "").toUpperCase()) {
            case "OWNER":
                return { label: "👑 Owner", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30" };
            case "ADMIN":
                return { label: "🛡️ Admin", cls: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30" };
            case "DISPATCHER":
                return { label: "🎧 Dispatcher", cls: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30" };
            case "TECHNICIAN":
                return { label: "🔧 Technician", cls: "bg-amber-600/10 text-amber-800 dark:text-amber-400 border-amber-600/30" };
            case "PLATFORM_ADMIN":
                return { label: "⚡ Super Admin", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30" };
            default:
                return { label: role || "Staff", cls: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200" };
        }
    };

    const roleBadge = getRoleBadge(user?.role);

    return (
        <div className="min-h-screen flex bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white">
            <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
            <div className="flex-1 flex flex-col min-w-0 min-h-screen bg-slate-50 dark:bg-[#030712] lg:pl-64">
                <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <button type="button" onClick={() => setMobileOpen(true)} className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 lg:hidden cursor-pointer" aria-label="Open sidebar navigation">
                            <Menu className="w-5 h-5" />
                        </button>
                        <div className="flex items-center gap-2">
                            <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate font-heading">{getPageTitle()}</span>
                            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 px-2 py-0.5 rounded-full">
                                <Activity className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />Live Ops
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-2.5">
                        <Button variant="outline" size="sm" onClick={() => navigate("/service-requests/new")} className="text-xs hidden sm:flex items-center gap-1.5 shadow-xs">
                            <PlusCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>New Request</span>
                        </Button>
                        <ThemeToggle />
                        <NotificationBell />
                        <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />
                        <div className="flex items-center gap-2.5 pl-1 text-right">
                            <div className="hidden md:flex flex-col text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                    <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{user?.fullName || user?.name || user?.email}</span>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${roleBadge.cls}`}>
                                        {roleBadge.label}
                                    </span>
                                </div>
                                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono font-medium">{organization?.name || "Workspace"}</span>
                            </div>
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-sm ring-1 ring-blue-500/20">
                                {(user?.fullName || user?.name || user?.email || "U")[0].toUpperCase()}
                            </div>
                        </div>
                    </div>
                </header>
                <main className="flex-1 overflow-x-hidden">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AppLayout;
