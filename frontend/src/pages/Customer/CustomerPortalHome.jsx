import React from "react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui";
import { User, Building2, Shield, LogOut } from "lucide-react";

export const CustomerPortalHome = () => {
    const { user, organization, logout } = useAuth();

    return (
        <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col items-center justify-center p-4 sm:p-4">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 text-center space-y-4 shadow-2xl backdrop-blur-sm">
                <div className="space-y-2">
                    <div className="inline-flex p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 mb-2">
                        <Shield className="w-8 h-8" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">Customer Portal</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Welcome to your customer service portal with{" "}
                        <strong className="text-slate-800 dark:text-slate-100">{organization?.name || "OpsPilot"}</strong>.
                    </p>
                </div>
                <div className="p-4 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-slate-800 text-left text-xs space-y-2.5">
                    <div className="flex items-center justify-between py-1 border-b border-slate-900">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Name</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">{user?.name || user?.fullName || "Customer"}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-900">
                        <span className="text-slate-500 dark:text-slate-400">Email</span>
                        <span className="font-medium text-slate-700 dark:text-slate-200 font-mono text-[11px]">{user?.email}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-900">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Organization</span>
                        <span className="font-medium text-slate-700 dark:text-slate-200">{organization?.name || "Assigned Workspace"}</span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                        <span className="text-slate-500 dark:text-slate-400">Role</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">
                            {user?.role || "CUSTOMER"}
                        </span>
                    </div>
                </div>
                <Button variant="secondary" size="sm" onClick={logout}
                    className="w-full text-xs font-semibold py-2.5 flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-red-700 transition-colors"
                >
                    <LogOut className="w-3.5 h-3.5" />Sign Out
                </Button>
            </div>
        </div>
    );
};

export default CustomerPortalHome;