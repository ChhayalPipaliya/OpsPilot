import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, LogOut, Shield, ChevronDown } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ThemeToggle } from "../ui/ThemeToggle";

const PlatformHeader = ({ onMenuClick }) => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [profileOpen, setProfileOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };

    return (
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shrink-0 shadow-xs">
            <div className="flex items-center justify-between px-4 sm:px-6 h-14">
                <div className="flex items-center gap-3">
                    <button onClick={onMenuClick} className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <Menu className="w-5 h-5" />
                    </button>
                    <div className="hidden sm:flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-violet-100 dark:bg-violet-950/60 flex items-center justify-center">
                            <Shield className="w-3 h-3 text-violet-600 dark:text-violet-400" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">Platform Control Center</span>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Platform Live</span>
                    </div>
                    <ThemeToggle size="sm" />
                    <div className="relative">
                        <button onClick={() => setProfileOpen(!profileOpen)}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center shrink-0 shadow-xs">
                                <span className="text-white text-[10px] font-bold">{user?.name?.charAt(0)?.toUpperCase() || "A"}</span>
                            </div>
                            <span className="hidden sm:block text-sm text-slate-800 dark:text-slate-200 font-medium [120px] truncate">{user?.name || "Super Admin"}</span>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                        {profileOpen && (
                            <>
                                <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)}/>
                                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-20 overflow-hidden">
                                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">{user?.email}</p>
                                        <span className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/80">
                                            PLATFORM_ADMIN
                                        </span>
                                    </div>
                                    <div className="p-1">
                                        <button className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors font-medium cursor-pointer"
                                            onClick={() => {
                                                setProfileOpen(false);
                                                handleLogout();
                                            }}
                                        >
                                            <LogOut className="w-3.5 h-3.5" />
                                            <span>Sign Out</span>
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default PlatformHeader;