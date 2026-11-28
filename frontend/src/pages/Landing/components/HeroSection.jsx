import React from "react";
import { useNavigate } from "react-router-dom";
import { 
    ArrowRight, PlayCircle, Layers, Cloud, Building2, Calendar, 
    TrendingUp, LayoutDashboard, Briefcase, Users, Wrench, 
    BarChart2, Settings, Clock, Sparkles, Search, Bell, Check, Receipt
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

export const HeroSection = () => {
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();

    return (
        <section id="hero" className="relative pt-16 pb-4 lg:pt-20 lg:pb-6 overflow-hidden bg-gradient-to-b from-blue-50/20 via-[#FBFAF8] to-[#FBFAF8]">
            <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden">
                <div className="absolute top-10 right-1/4 w-[460px] h-[460px] bg-gradient-to-tr from-lime-200/35 via-emerald-100/25 to-transparent rounded-full blur-3xl opacity-60" />
                <div className="absolute top-16 right-12 w-[520px] h-[520px] bg-gradient-to-bl from-blue-200/40 via-sky-100/25 to-transparent rounded-full blur-3xl opacity-70" />
            </div>
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-0 w-full">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 xl:gap-10 items-center">
                    <div className="lg:col-span-6 xl:col-span-5 text-left">
                        <div className="inline-block text-xs font-bold uppercase tracking-[0.08em] text-[#1D68FE] mb-3.5 font-sans">
                            Service Management Platform + Marketplace
                        </div>
                        <div className="flex items-stretch gap-3.5 mb-5">
                            <div className="w-1.5 bg-[#1D68FE] rounded-full shrink-0 my-0.5" />
                            <h1 className="text-4xl sm:text-5xl lg:text-[2.85rem] xl:text-[3.2rem] font-semibold text-[#022456] tracking-tight leading-[1.14] font-heading">
                                More Control.<br />
                                Better Service.<br />
                                Bigger Growth.
                            </h1>
                        </div>
                        <p className="text-base sm:text-lg text-slate-500 leading-relaxed mb-7 max-w-lg">
                            OpsPilot is a powerful platform that helps service companies manage operations and connect with customers — across 8 industries, all in one place.
                        </p>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 mb-8">
                            {isAuthenticated ? (
                                <button 
                                    onClick={() => navigate("/dashboard")}
                                    className="flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1D68FE] text-white font-semibold rounded-xl hover:bg-blue-700 transition-all shadow-md shadow-blue-600/25 hover:shadow-blue-600/35 hover:-translate-y-0.5 text-sm"
                                >
                                    Explore Platform <ArrowRight className="w-4 h-4" />
                                </button>
                            ) : (
                                <button onClick={() => navigate("/register")}
                                    className="flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1D68FE] text-white font-semibold rounded-xl hover:bg-blue-700 transition-all shadow-md shadow-blue-600/25 hover:shadow-blue-600/35 hover:-translate-y-0.5 text-sm"
                                >
                                    Explore Platform <ArrowRight className="w-4 h-4" />
                                </button>
                            )}
                            <button type="button"
                                className="flex items-center justify-center gap-2 px-5 py-3.5 bg-white text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-all border border-slate-200/80 shadow-xs text-sm cursor-default"
                            >
                                <PlayCircle className="w-4 h-4 text-[#1D68FE]" />
                                Watch Video
                            </button>
                        </div>
                        <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800 pt-2">
                            <div className="flex items-center gap-2.5 pr-3">
                                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1D68FE] dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900 font-bold text-xs">
                                    8
                                </div>
                                <div className="text-left leading-tight">
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Service</p>
                                    <p className="text-xs font-bold text-[#022456] dark:text-white">Industries</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2.5 px-3">
                                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1D68FE] dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900">
                                    <Cloud className="w-4 h-4" />
                                </div>
                                <div className="text-left leading-tight">
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">SaaS + Marketplace</p>
                                    <p className="text-xs font-bold text-[#022456] dark:text-white">Model</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2.5 pl-3">
                                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1D68FE] dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900">
                                    <Layers className="w-4 h-4" />
                                </div>
                                <div className="text-left leading-tight">
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Multi-Tenant</p>
                                    <p className="text-xs font-bold text-[#022456] dark:text-white">Architecture</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="lg:col-span-6 xl:col-span-7">
                        <div className="relative mx-auto max-w-2xl lg:max-w-none pt-4 pb-6">
                            <div className="absolute top-4 -left-10 sm:-left-14 w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-[#bef264] opacity-90 pointer-events-none z-0" />
                            <div className="absolute -top-6 right-2 sm:right-6 w-68 h-68 sm:w-76 sm:h-76 rounded-full bg-[#e0f2fe]/80 opacity-80 pointer-events-none z-0" />
                            <div className="absolute top-1/2 -right-6 sm:-right-8 -translate-y-1/2 w-24 h-24 rounded-full bg-[#1D68FE] opacity-90 pointer-events-none z-0 hidden lg:block" />
                            <div className="absolute -top-4 right-8 w-12 h-12 rounded-full border border-blue-400/60 pointer-events-none z-0 hidden lg:block" />
                            <svg className="absolute -top-12 -right-8 w-80 h-80 sm:w-96 sm:h-96 pointer-events-none z-0 opacity-40 text-slate-400" viewBox="0 0 200 200">
                                <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
                            </svg>
                            <svg className="absolute top-10 -left-10 w-24 h-16 pointer-events-none z-0 opacity-45 text-[#1D68FE] hidden xl:block" viewBox="0 0 100 60">
                                <path d="M 10,40 Q 50,10 90,30" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                            </svg>

                            <div className="hidden xl:block absolute -right-6 top-1/4 translate-y-4 pointer-events-none z-0 select-none">
                                <svg width="70" height="110" viewBox="0 0 70 110" fill="none">
                                    <path d="M 35,65 Q 15,35 18,15 Q 32,25 35,65 Z" fill="#22c55e" opacity="0.85" />
                                    <path d="M 35,65 Q 55,40 50,20 Q 38,30 35,65 Z" fill="#16a34a" opacity="0.9" />
                                    <path d="M 35,65 Q 40,30 35,10 Q 30,30 35,65 Z" fill="#4ade80" opacity="0.8" />
                                    <path d="M 22,65 L 48,65 L 44,95 L 26,95 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
                                    <ellipse cx="35" cy="65" rx="13" ry="3" fill="#e2e8f0" />
                                </svg>
                            </div>
                            <div className="relative z-10 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 shadow-[0_22px_55px_-12px_rgba(2,36,86,0.18)] overflow-hidden transition-all duration-500 lg:[transform:perspective(1200px)_rotateY(-6deg)_rotateX(4deg)_rotateZ(2deg)] hover:transform-none">
                                <div className="h-7 bg-white/90 dark:bg-slate-800/90 border-b border-slate-100 dark:border-slate-800 px-3.5 flex items-center justify-between rounded-t-2xl">
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                                        <div className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-5 h-5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400">
                                            <Search className="w-3 h-3" />
                                        </div>
                                        <div className="w-5 h-5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400">
                                            <Bell className="w-3 h-3" />
                                        </div>
                                        <div className="w-5 h-5 rounded-md bg-[#1D68FE] flex items-center justify-center text-white shadow-2xs">
                                            <Users className="w-3 h-3" />
                                        </div>
                                    </div>
                                </div>
                                <div className="flex bg-slate-50/40 dark:bg-slate-950/40 min-h-[420px]">
                                    <div className="w-40 my-2 ml-2 mb-2 rounded-xl bg-slate-900 dark:bg-slate-900 border border-slate-800 text-slate-300 p-3 hidden sm:flex flex-col text-xs justify-between shadow-xs">
                                        <div>
                                            <div className="flex items-center gap-2 text-white font-bold mb-3 pb-2 border-b border-slate-800">
                                                <div className="w-5 h-5 rounded bg-[#1D68FE] text-white flex items-center justify-center text-[10px]">O</div>
                                                <span className="text-xs">OpsPilot</span>
                                            </div>
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 font-medium text-[11px]">
                                                    <LayoutDashboard className="w-3.5 h-3.5" />
                                                    <span>Dashboard</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Briefcase className="w-3.5 h-3.5" />
                                                    <span>Jobs</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Users className="w-3.5 h-3.5" />
                                                    <span>Customers</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Wrench className="w-3.5 h-3.5" />
                                                    <span>Technicians</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Receipt className="w-3.5 h-3.5" />
                                                    <span>Invoices</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <BarChart2 className="w-3.5 h-3.5" />
                                                    <span>Reports</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Layers className="w-3.5 h-3.5" />
                                                    <span>Inventory</span>
                                                </div>
                                                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-[11px]">
                                                    <Settings className="w-3.5 h-3.5" />
                                                    <span>Settings</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex-1 p-4 space-y-3">
                                        <div className="flex items-center justify-between pb-1">
                                            <div>
                                                <h4 className="text-sm font-bold text-[#022456] dark:text-white flex items-center gap-1.5">
                                                    Good Morning, Admin 👋
                                                </h4>
                                                <p className="text-[11px] text-slate-400 dark:text-slate-500">Here's what's happening today.</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-4 gap-2.5">
                                            {[
                                                { label: "Total Jobs", val: "24", col: "text-[#022456] dark:text-white", icon: Briefcase },
                                                { label: "In Progress", val: "12", col: "text-[#1D68FE] dark:text-blue-400", icon: Clock },
                                                { label: "Completed", val: "10", col: "text-emerald-600 dark:text-emerald-400", icon: Sparkles },
                                                { label: "Pending", val: "2", col: "text-amber-600 dark:text-amber-400", icon: Calendar },
                                            ].map((s, idx) => {
                                                const Icon = s.icon;
                                                return (
                                                    <div key={idx} className="bg-white dark:bg-slate-900 rounded-xl p-2.5 shadow-xs border border-slate-100 dark:border-slate-800">
                                                        <div className="flex items-center justify-between text-slate-400 mb-0.5">
                                                            <p className="text-[10.5px] font-medium">{s.label}</p>
                                                            <Icon className="w-3 h-3 opacity-60" />
                                                        </div>
                                                        <p className={`text-base font-bold ${s.col} leading-tight`}>{s.val}</p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                            <div className="md:col-span-7 bg-white dark:bg-slate-900 rounded-xl p-3 shadow-xs border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <span className="text-xs font-bold text-[#022456] dark:text-white">Job Overview</span>
                                                    <span className="text-[10.5px] text-[#1D68FE] dark:text-blue-400 font-medium">Weekly ▾</span>
                                                </div>
                                                <div className="relative">
                                                    <svg viewBox="0 0 260 70" className="w-full h-16 overflow-visible">
                                                        <defs>
                                                            <linearGradient id="heroChartGradMulti" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="0%" stopColor="#1D68FE" stopOpacity="0.28" />
                                                                <stop offset="100%" stopColor="#1D68FE" stopOpacity="0.0" />
                                                            </linearGradient>
                                                        </defs>
                                                        <line x1="0" y1="15" x2="260" y2="15" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="2 2" className="dark:stroke-slate-800" />
                                                        <line x1="0" y1="35" x2="260" y2="35" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="2 2" className="dark:stroke-slate-800" />
                                                        <line x1="0" y1="55" x2="260" y2="55" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="2 2" className="dark:stroke-slate-800" />
                                                        <path d="M 0,55 C 30,30 50,58 80,38 C 110,18 135,48 165,22 C 195,0 225,45 260,25 L 260,65 L 0,65 Z" fill="url(#heroChartGradMulti)" />
                                                        <path d="M 0,55 C 30,30 50,58 80,38 C 110,18 135,48 165,22 C 195,0 225,45 260,25" fill="none" stroke="#1D68FE" strokeWidth="2.2" strokeLinecap="round" />
                                                        <circle cx="80" cy="38" r="2.5" fill="#1D68FE" />
                                                        <circle cx="165" cy="22" r="3" fill="#1D68FE" />
                                                        <circle cx="260" cy="25" r="3" fill="#1D68FE" />
                                                    </svg>
                                                    <div className="flex justify-between text-[10px] text-slate-400 pt-1 font-sans">
                                                        <span>Mon</span>
                                                        <span>Tue</span>
                                                        <span>Wed</span>
                                                        <span>Thu</span>
                                                        <span>Fri</span>
                                                        <span>Sat</span>
                                                        <span>Sun</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="md:col-span-5 bg-white dark:bg-slate-900 rounded-xl p-3 shadow-xs border border-slate-100 dark:border-slate-800">
                                                <p className="text-xs font-bold text-[#022456] dark:text-white mb-1.5">Recent Jobs</p>
                                                <div className="space-y-1.5 text-[10px]">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#1D68FE] dark:text-blue-400 text-[9px] font-bold flex items-center justify-center">J</div>
                                                            <div className="text-left leading-tight">
                                                                <p className="text-slate-800 dark:text-slate-200 font-semibold truncate">AC Service</p>
                                                                <p className="text-[8.5px] text-slate-400">John Mathewson</p>
                                                            </div>
                                                        </div>
                                                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded text-[9.5px]">Completed</span>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#1D68FE] dark:text-blue-400 text-[9px] font-bold flex items-center justify-center">R</div>
                                                            <div className="text-left leading-tight">
                                                                <p className="text-slate-800 dark:text-slate-200 font-semibold truncate">Solar Installation</p>
                                                                <p className="text-[8.5px] text-slate-400">Ramesh Patel</p>
                                                            </div>
                                                        </div>
                                                        <span className="text-[#1D68FE] dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 rounded text-[9.5px]">In Progress</span>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="w-4 h-4 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 text-[9px] font-bold flex items-center justify-center">A</div>
                                                            <div className="text-left leading-tight">
                                                                <p className="text-slate-800 dark:text-slate-200 font-semibold truncate">Plumbing Repair</p>
                                                                <p className="text-[8.5px] text-slate-400">Amit Sharma</p>
                                                            </div>
                                                        </div>
                                                        <span className="text-amber-700 dark:text-amber-400 font-semibold bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded text-[9.5px]">Pending</span>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 text-[9px] font-bold flex items-center justify-center">S</div>
                                                            <div className="text-left leading-tight">
                                                                <p className="text-slate-800 dark:text-slate-200 font-semibold truncate">Electrical Repair</p>
                                                                <p className="text-[8.5px] text-slate-400">Suresh Kumar</p>
                                                            </div>
                                                        </div>
                                                        <span className="text-indigo-700 dark:text-indigo-400 font-semibold bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 rounded text-[9.5px]">Scheduled</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 shadow-xs border border-slate-100 dark:border-slate-800">
                                                <p className="text-[11px] font-bold text-[#022456] dark:text-white mb-1.5">Today's Schedule</p>
                                                <div className="space-y-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                                                        <span className="truncate pr-1 text-slate-700 dark:text-slate-300 font-medium">AC Service - Home / Rohit Sharma</span>
                                                        <span className="text-blue-600 dark:text-blue-400 text-[9px] font-semibold shrink-0">In Progress</span>
                                                    </div>
                                                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                                                        <span className="truncate pr-1 text-slate-700 dark:text-slate-300 font-medium">Water Purifier Service - Office / Amit Patel</span>
                                                        <span className="text-amber-600 dark:text-amber-400 text-[9px] font-semibold shrink-0">Pending</span>
                                                    </div>
                                                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                                                        <span className="truncate pr-1 text-slate-700 dark:text-slate-300 font-medium">CCTV Installation - Shop / Sanjay Kumar</span>
                                                        <span className="text-amber-600 dark:text-amber-400 text-[9px] font-semibold shrink-0">Pending</span>
                                                    </div>
                                                    <div className="flex items-center justify-between pt-0.5">
                                                        <span className="truncate pr-1 text-slate-700 dark:text-slate-300 font-medium">Electrical Repair - Residence / Vikash Singh</span>
                                                        <span className="text-slate-500 dark:text-slate-400 text-[9px] font-semibold shrink-0">Scheduled</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 shadow-xs border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <p className="text-[11px] font-bold text-[#022456] dark:text-white flex items-center gap-1">
                                                        <Calendar className="w-3.5 h-3.5 text-[#1D68FE]" />
                                                        April 2025
                                                    </p>
                                                    <span className="text-[9px] text-slate-400">&lsaquo; &rsaquo;</span>
                                                </div>
                                                <div className="grid grid-cols-7 gap-1 text-[10px] text-center font-sans text-slate-400">
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">M</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">T</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">W</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">T</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">F</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">S</span>
                                                    <span className="text-slate-500 dark:text-slate-400 font-bold">S</span>  
                                                    <span className="text-slate-300 dark:text-slate-600">30</span>
                                                    <span className="text-slate-300 dark:text-slate-600">31</span>
                                                    <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                                                    <span>6</span><span>7</span><span>8</span><span>9</span><span>10</span><span>11</span><span>12</span>
                                                    <span>13</span><span>14</span><span className="text-[#1D68FE] font-bold bg-blue-50 dark:bg-blue-950/60 rounded">15</span><span>16</span><span>17</span><span>18</span><span>19</span>
                                                    <span>20</span><span>21</span><span>22</span><span>23</span><span>24</span><span>25</span><span>26</span>
                                                </div>
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </div>
                            <div className="absolute -bottom-3 right-6 sm:right-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl px-3.5 py-2 border border-slate-200/90 dark:border-slate-800 shadow-[0_12px_28px_rgba(2,36,86,0.12)] flex items-center gap-2.5 z-20">
                                <div className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </div>
                                <div className="text-left text-xs leading-tight">
                                    <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">Service requests</p>
                                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">are up <span className="text-emerald-600 dark:text-emerald-400 font-bold">31% this week</span></p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default HeroSection;