import React, { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, CalendarPlus, Clock, Wrench, FileText, Receipt, CreditCard, History, User, LogOut, Menu, X, Shield, Headphones, MessageSquare, Phone, LucideIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getTradeConfig } from "../utils/customerPortalConfig";
import { Modal, Button, ThemeToggle } from "../components/ui";

interface CustomerNavItem {
    to: string;
    label: string;
    icon: LucideIcon;
    end: boolean;
}

export const CustomerLayout: React.FC = () => {
    const { user, organization, logout } = useAuth();
    const navigate = useNavigate();
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [supportModalOpen, setSupportModalOpen] = useState(false);

    const handleLogout = async () => {
        try {
            await logout();
        } finally {
            navigate("/login");
        }
    };

    const trade = getTradeConfig(organization?.businessType || (user as any)?.businessType);
    const TradeIcon = trade.icon;

    const navItems: CustomerNavItem[] = [
        { to: "/customer", label: "Dashboard", icon: LayoutDashboard, end: true },
        { to: "/customer/book", label: "Book a Service", icon: CalendarPlus, end: false },
        { to: "/customer/requests", label: "My Requests", icon: Clock, end: false },
        { to: "/customer/jobs", label: "My Jobs", icon: Wrench, end: false },
        { to: "/customer/quotations", label: "Quotations", icon: FileText, end: false },
        { to: "/customer/invoices", label: "Invoices", icon: Receipt, end: false },
        { to: "/customer/payments", label: "Payments", icon: CreditCard, end: false },
        { to: "/customer/history", label: "Service History", icon: History, end: false },
        { to: "/customer/profile", label: "Profile", icon: User, end: false },
    ];

    const customerName = user?.fullName || (user as any)?.customerName || user?.name || "Customer";
    const orgName = organization?.name || (user as any)?.businessName || "OpsPilot";

    return (
        <div className="min-h-screen flex bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white font-sans antialiased overflow-x-hidden print:bg-white print:text-slate-900 print:min-h-0 print:block">
            <aside className="hidden lg:flex flex-col w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 fixed top-0 left-0 h-screen z-30 print:hidden shadow-xs">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/20 flex-shrink-0">
                            <Shield className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white font-heading truncate">{orgName}</span>
                            </div>
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-blue-600 dark:text-blue-400 font-mono">Customer Portal</span>
                        </div>
                    </div>
                    <div className="pt-1">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${trade.badgeBg}`}>
                            <TradeIcon className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{trade.name}</span>
                        </span>
                    </div>
                </div>
                <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink key={item.to} to={item.to} end={item.end}
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${isActive
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                    }`
                                }
                            >
                                <Icon className="w-4 h-4 flex-shrink-0" />
                                <span className="truncate">{item.label}</span>
                            </NavLink>
                        );
                    })}
                </nav>
                <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
                    <button
                        type="button"
                        onClick={() => setSupportModalOpen(true)}
                        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                    >
                        <Headphones className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Support & WhatsApp</span>
                    </button>
                    <NavLink to="/customer/profile" className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-xs font-bold flex-shrink-0">
                            <User className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">{customerName}</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">{user?.email}</span>
                        </div>
                    </NavLink>
                    <button onClick={handleLogout} className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer">
                        <LogOut className="w-3.5 h-3.5" />Sign Out
                    </button>
                </div>
            </aside>
            {mobileDrawerOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 backdrop-blur-xs lg:hidden transition-opacity print:hidden" onClick={() => setMobileDrawerOpen(false)}>
                    <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold flex-shrink-0">
                                        <Shield className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">{orgName}</span>
                                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono font-medium">Customer Portal</span>
                                    </div>
                                </div>
                                <button onClick={() => setMobileDrawerOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close menu">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <nav className="space-y-1">
                                {navItems.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileDrawerOpen(false)}
                                            className={({ isActive }) =>
                                                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] transition-colors ${isActive
                                                    ? "bg-blue-600 text-white font-bold shadow-xs"
                                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                                }`
                                            }
                                        >
                                            <Icon className="w-4 h-4 flex-shrink-0" />
                                            <span>{item.label}</span>
                                        </NavLink>
                                    );
                                })}
                            </nav>
                        </div>
                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            <button
                                type="button"
                                onClick={() => { setMobileDrawerOpen(false); setSupportModalOpen(true); }}
                                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                            >
                                <Headphones className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Support Desk</span>
                            </button>
                            <div className="px-2 py-1">
                                <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">{customerName}</span>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">{user?.email}</span>
                            </div>
                            <button onClick={handleLogout} className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 min-h-[44px]">
                                <LogOut className="w-4 h-4" />Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="flex-1 flex flex-col min-w-0 min-h-screen lg:pl-64 print:pl-0 print:min-h-0 print:block">
                <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 print:hidden shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <button type="button" onClick={() => setMobileDrawerOpen(true)} aria-label="Open navigation menu"
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 lg:hidden cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate font-heading">{orgName}</span>
                                <span className="hidden xs:inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 px-2 py-0.5 rounded-full font-mono">Customer</span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Hello,{" "}
                                <strong className="text-slate-800 dark:text-slate-200 font-semibold">{customerName}</strong>
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <ThemeToggle />
                        <button
                            type="button"
                            onClick={() => setSupportModalOpen(true)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 transition-colors cursor-pointer"
                        >
                            <Headphones className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span className="hidden sm:inline">Help & Support</span>
                        </button>
                        <NavLink to="/customer/profile"
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                            <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span className="hidden sm:inline">Profile</span>
                        </NavLink>
                        <button onClick={handleLogout} title="Sign Out"
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-slate-200 dark:border-slate-700 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </header>
                <main className="flex-1 w-full p-3 sm:p-4 lg:p-5 print:p-0 print:m-0 print:w-full print:bg-white bg-slate-50 dark:bg-[#030712]">
                    <Outlet />
                </main>
            </div>

            <Modal
                isOpen={supportModalOpen}
                onClose={() => setSupportModalOpen(false)}
                title="Customer Support & Help Desk"
                maxWidth="md"
            >
                <div className="space-y-4 text-xs">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-semibold block">Service Provider</span>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{orgName}</h4>
                        <p className="text-slate-600 dark:text-slate-400 text-[11px]">Direct customer assistance for service queries, scheduling, or technical support.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <a
                            href={`https://wa.me/${(organization?.phone || "919876543210").replace(/\D/g, "")}?text=${encodeURIComponent(
                                `Hello ${orgName} Support, I am ${customerName}. I need assistance regarding my service account.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 flex items-center gap-3 transition-colors group shadow-xs"
                        >
                            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                <MessageSquare className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white block">WhatsApp Chat</span>
                                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block font-mono font-medium">1-Tap Instant Message</span>
                            </div>
                        </a>

                        <a
                            href={`tel:${organization?.phone || "+919876543210"}`}
                            className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-800 dark:text-blue-200 flex items-center gap-3 transition-colors group shadow-xs"
                        >
                            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                <Phone className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white block">Call Helpline</span>
                                <span className="text-[10px] text-blue-700 dark:text-blue-400 block font-mono font-medium">{organization?.phone || "+91 98765 43210"}</span>
                            </div>
                        </a>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white block text-[11px] uppercase tracking-wider font-mono">Helpful Tips</span>
                        <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400 list-disc list-inside">
                            <li><strong className="text-slate-800 dark:text-slate-200">Track Technician:</strong> Go to <span className="text-blue-600 dark:text-blue-400 font-medium">My Jobs</span> when status is <em>EN ROUTE</em> for live GPS.</li>
                            <li><strong className="text-slate-800 dark:text-slate-200">Job Completion OTP:</strong> Available on the job details screen once the technician finishes on-site work.</li>
                            <li><strong className="text-slate-800 dark:text-slate-200">Estimates & Invoices:</strong> You can approve quotations and pay GST invoices directly online via UPI/Card.</li>
                        </ul>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSupportModalOpen(false)}
                        className="w-full text-xs"
                    >
                        Close
                    </Button>
                </div>
            </Modal>
        </div>
    );
};

export default CustomerLayout;
