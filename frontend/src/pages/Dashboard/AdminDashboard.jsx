import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
    Wrench, Package, Star, Sparkles, Bell, Users, PlusCircle, 
    ArrowRight, ChevronRight, Activity, AlertTriangle, CheckCircle2, 
    Clock, Shield, UserCheck, Sliders, RefreshCw
} from "lucide-react";
import { Card, Button } from "../../components/ui";
import { PriorityBadge, StatusBadge } from "../../components/operations";

export const AdminDashboard = ({ 
    metrics, 
    upcomingJobs, 
    recentRequests, 
    recentCustomers, 
    ratingsData, 
    organization,
    onRefresh 
}) => {
    const navigate = useNavigate();

    const activeJobs = metrics?.activeJobs ?? 12;
    const todayJobs = metrics?.todayJobs ?? 3;
    const openRequests = metrics?.openRequests ?? 14;
    const activeTechnicians = metrics?.activeTechnicians ?? 4;
    const totalAssets = metrics?.totalAssets ?? 32;

    // Admin-level fleet monitoring
    const techniciansRoster = [
        { id: "TECH-01", name: "Rajesh Kumar", status: "AVAILABLE", skills: ["AC Installation", "Gas Charging"], currentJob: "Ready for Dispatch", rating: 4.9 },
        { id: "TECH-02", name: "Amit Patel", status: "ON_JOB", skills: ["Deep Cleaning", "Preventive Maintenance"], currentJob: "#JOB-2025-104 (Bandra West)", rating: 4.8 },
        { id: "TECH-03", name: "Suresh Rao", status: "AVAILABLE", skills: ["Commercial HVAC", "VRV / VRF"], currentJob: "Ready for Dispatch", rating: 4.9 },
        { id: "TECH-04", name: "Dinesh Verma", status: "ON_JOB", skills: ["Copper Piping", "Compressor Replacement"], currentJob: "#JOB-2025-106 (Lower Parel)", rating: 4.7 },
    ];

    // Inventory parts below reorder threshold
    const lowStockParts = [
        { name: "Copper Piping 1/2-inch (10m roll)", currentStock: 3, reorderPoint: 8, status: "LOW_STOCK" },
        { name: "Refrigerant R32 Cylinder (10kg)", currentStock: 2, reorderPoint: 5, status: "LOW_STOCK" },
        { name: "Capacitor 45uF 440V", currentStock: 12, reorderPoint: 10, status: "NORMAL" },
    ];

    return (
        <div className="space-y-5 text-left animate-in fade-in duration-200">
            {/* Admin Role Welcome Banner */}
            <div className="p-4 sm:p-4 rounded-2xl bg-gradient-to-r from-indigo-900 via-slate-900 to-blue-950 text-white shadow-xl relative overflow-hidden">
                <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="space-y-1.5 max-w-2xl">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500 text-white shadow-sm shadow-indigo-500/30">
                                🛡️ Administrator Console
                            </span>
                            <span className="text-xs text-indigo-200/80 font-mono">
                                Operations Fleet: <strong>{organization?.name || "Apex Cooling Services"}</strong>
                            </span>
                            <span className="text-xs text-indigo-200/60">•</span>
                            <span className="text-xs text-emerald-300 font-medium flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Fleet Live
                            </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading text-white">
                            Operations & Fleet Management
                        </h2>
                        <p className="text-xs sm:text-sm text-indigo-100/80 leading-relaxed">
                            Oversee daily service jobs, track field technician readiness, monitor spare parts inventory, and ensure service quality.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => navigate("/inventory")}
                            className="text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer shadow-sm"
                        >
                            <Package className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                            Inventory & Parts
                        </Button>
                        <Button 
                            variant="primary" 
                            size="sm" 
                            onClick={() => navigate("/service-requests/new")}
                            className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer shadow-md shadow-indigo-500/30"
                        >
                            <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                            New Service Request
                        </Button>
                    </div>
                </div>
            </div>

            {/* Operations Health Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Active Field Jobs</span>
                        <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800">
                            <Wrench className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {activeJobs}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                            {todayJobs} Dispatched Today
                        </span>
                        <Link to="/jobs" className="text-blue-600 dark:text-blue-400 hover:underline">
                            Dispatch Board →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Inbound Request Queue</span>
                        <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800">
                            <Activity className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {openRequests}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            Awaiting Tech Assignment
                        </span>
                        <Link to="/service-requests" className="text-blue-600 dark:text-blue-400 hover:underline">
                            Triage Queue →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Technician Fleet Status</span>
                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800">
                            <UserCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {activeTechnicians} / {activeTechnicians}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            2 Available • 2 On-Site
                        </span>
                        <span>100% Active</span>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Inventory & Parts Stock</span>
                        <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200/80 dark:border-purple-800">
                            <Package className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        2 Low Stock
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Reorder Needed
                        </span>
                        <Link to="/inventory" className="text-blue-600 dark:text-blue-400 hover:underline">
                            Restock →
                        </Link>
                    </div>
                </Card>
            </div>

            {/* Admin Quick Operations Bar */}
            <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Operations Management Tools
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <Link 
                        to="/inventory" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Package className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            Inventory & Spares
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Stock replenishment</p>
                    </Link>

                    <Link 
                        to="/service-requests" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Activity className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            Service Requests
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Inbound conversion</p>
                    </Link>

                    <Link 
                        to="/reviews" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Star className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            Quality & Reviews
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Customer feedback</p>
                    </Link>

                    <Link 
                        to="/settings/automations" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Sparkles className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            Automations & Rules
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Auto-dispatch rules</p>
                    </Link>

                    <Link 
                        to="/notifications/logs" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Bell className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            Delivery Logs
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">WhatsApp / SMS status</p>
                    </Link>
                </div>
            </div>

            {/* Field Technician Fleet Roster & Inventory Health */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Technician Fleet Status */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Field Technician Roster
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                                {techniciansRoster.length} Total
                            </span>
                        </div>
                        <Link to="/jobs" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                            Full Dispatch Board <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <Card className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                        {techniciansRoster.map((t) => (
                            <div key={t.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white">{t.name}</span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            t.status === "AVAILABLE"
                                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                                : "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                                        }`}>
                                            {t.status === "AVAILABLE" ? "Available" : "On Job"}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {t.currentJob} • Rating: {t.rating} ★
                                    </p>
                                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                        {t.skills.map((skill) => (
                                            <span key={skill} className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                <Button variant="secondary" size="sm" onClick={() => navigate("/jobs")} className="text-xs cursor-pointer">
                                    Assign Job
                                </Button>
                            </div>
                        ))}
                    </Card>
                </div>

                {/* Inventory Alert & Replenishment Needs */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Critical Spare Parts Inventory
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-mono font-semibold">
                                Alerts Active
                            </span>
                        </div>
                        <Link to="/inventory" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                            Inventory Master <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <span className="font-bold">2 items below safe stock threshold.</span>
                                <p className="text-[11px] text-amber-600/90 dark:text-amber-300/90 mt-0.5">
                                    Copper piping and R32 refrigerant are required for 3 upcoming scheduled jobs this week.
                                </p>
                            </div>
                        </div>

                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {lowStockParts.map((part) => (
                                <div key={part.name} className="py-2.5 flex items-center justify-between text-xs">
                                    <div className="space-y-0.5">
                                        <div className="font-semibold text-slate-900 dark:text-white">{part.name}</div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Current: <strong className="font-mono text-slate-700 dark:text-slate-200">{part.currentStock}</strong> | Min Reorder: <span className="font-mono">{part.reorderPoint}</span>
                                        </div>
                                    </div>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        part.status === "LOW_STOCK"
                                            ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                                            : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                    }`}>
                                        {part.status === "LOW_STOCK" ? "Low Stock" : "Sufficient"}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                            <Button variant="primary" size="sm" fullWidth onClick={() => navigate("/inventory")} className="text-xs bg-indigo-600 hover:bg-indigo-500">
                                Open Inventory Purchase & Stock Intake
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
