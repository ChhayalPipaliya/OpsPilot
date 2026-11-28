import React from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { CalendarClock, Wrench, CheckCircle2, User, LogOut, Smartphone, LucideIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ThemeToggle } from "../components/ui/ThemeToggle";

interface NavItem {
    to: string;
    label: string;
    icon: LucideIcon;
    end: boolean;
}

export const TechnicianLayout: React.FC = () => {
    const { organization, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login");
        } catch {
            navigate("/login");
        }
    };

    const navItems: NavItem[] = [
        { to: "/technician", label: "Today", icon: CalendarClock, end: true },
        { to: "/technician/jobs", label: "Jobs", icon: Wrench, end: false },
        { to: "/technician/history", label: "History", icon: CheckCircle2, end: false },
        { to: "/technician/profile", label: "Profile", icon: User, end: false },
    ];

    return (
        <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white font-sans antialiased">
            <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 sm:px-6 shadow-xs">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/20 flex-shrink-0">
                            <Smartphone className="w-4 h-4" />
                        </div>
                        <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white font-heading">OpsPilot</span>
                                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80">Field Tech</span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-medium">{organization?.name || "Field Services"}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="hidden xs:flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Online</span>
                        </div>
                        <ThemeToggle size="sm" />
                        <button onClick={handleLogout} title="Sign Out" className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer">
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </header>
            <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-4 py-3 pb-24"><Outlet /></main>
            <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-lg">
                <div className="max-w-3xl mx-auto px-2">
                    <div className="flex items-center justify-around h-16">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            return (
                                <NavLink key={item.to} to={item.to} end={item.end}
                                    className={({ isActive }) =>
                                        `flex flex-col items-center justify-center flex-1 py-1 min-h-[48px] touch-manipulation transition-colors duration-150 ${isActive
                                            ? "text-blue-600 dark:text-blue-400 font-semibold"
                                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                        }`
                                    }
                                >
                                    {({ isActive }) => (
                                        <>
                                            <div className="relative">
                                                <Icon className={`w-5 h-5 transition-transform duration-150 ${isActive ? "scale-110" : ""}`}/>
                                                {isActive && (
                                                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-blue-600 shadow-xs shadow-blue-500" />
                                                )}
                                            </div>
                                            <span className="text-[11px] mt-1 tracking-tight">{item.label}</span>
                                        </>
                                    )}
                                </NavLink>
                            );
                        })}
                    </div>
                </div>
            </nav>
        </div>
    );
};

export default TechnicianLayout;
