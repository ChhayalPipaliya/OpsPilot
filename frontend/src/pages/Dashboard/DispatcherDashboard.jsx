import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
    Headphones, Wrench, Clock, AlertTriangle, PlusCircle, 
    ArrowRight, ChevronRight, CheckCircle2, UserCheck, MapPin, 
    Compass, Phone, Calendar, Zap, AlertCircle
} from "lucide-react";
import { Card, Button } from "../../components/ui";
import { PriorityBadge, StatusBadge } from "../../components/operations";

export const DispatcherDashboard = ({ 
    metrics, 
    upcomingJobs, 
    recentRequests, 
    organization,
    onRefresh 
}) => {
    const navigate = useNavigate();

    const todayJobs = metrics?.todayJobs ?? 3;
    const openRequests = metrics?.openRequests ?? 14;
    const activeJobs = metrics?.activeJobs ?? 12;
    const activeTechnicians = metrics?.activeTechnicians ?? 4;

    // Unassigned incoming service requests needing urgent technician dispatch
    const unassignedQueue = [
        { id: "REQ-AC-001", customer: "Rajesh Patel", title: "AC gas charging and leak arrest", priority: "URGENT", location: "Bandra West, Mumbai", time: "15 mins ago", service: "AC / HVAC" },
        { id: "REQ-AC-002", customer: "Mehul Shah", title: "Pre-summer multi-point preventive maintenance", priority: "HIGH", location: "Juhu, Mumbai", time: "42 mins ago", service: "AC / HVAC" },
        { id: "REQ-AC-004", customer: "Amit Joshi", title: "Window AC foam jet service", priority: "MEDIUM", location: "Powai, Mumbai", time: "1 hour ago", service: "AC / HVAC" },
    ];

    // Real-time technician availability board
    const techniciansAvailable = [
        { id: "TECH-01", name: "Rajesh Kumar", status: "AVAILABLE", phone: "+91 97111 00001", specialty: "Gas Charging, Diagnostics", zone: "Bandra / Khar" },
        { id: "TECH-03", name: "Suresh Rao", status: "AVAILABLE", phone: "+91 97111 00003", specialty: "Commercial HVAC, Ductable", zone: "Andheri / Juhu" },
        { id: "TECH-02", name: "Amit Patel", status: "ON_JOB", phone: "+91 97111 00002", specialty: "Deep Cleaning & Maintenance", zone: "On Job #JOB-104 (ETA 45m)" },
        { id: "TECH-04", name: "Dinesh Verma", status: "ON_JOB", phone: "+91 97111 00004", specialty: "Compressor Replacement", zone: "On Job #JOB-106 (ETA 1h 20m)" },
    ];

    return (
        <div className="space-y-5 text-left animate-in fade-in duration-200">
            {/* Dispatcher Role Welcome Banner */}
            <div className="p-4 sm:p-4 rounded-2xl bg-gradient-to-r from-sky-900 via-blue-900 to-slate-900 text-white shadow-xl relative overflow-hidden">
                <div className="absolute right-0 top-0 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="space-y-1.5 max-w-2xl">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-500 text-white shadow-sm shadow-sky-500/30">
                                🎧 Live Dispatcher Console
                            </span>
                            <span className="text-xs text-sky-200/80 font-mono">
                                Dispatch Zone: <strong>{organization?.name || "Apex Cooling Services"}</strong>
                            </span>
                            <span className="text-xs text-sky-200/60">•</span>
                            <span className="text-xs text-emerald-300 font-medium flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live Queue Active
                            </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading text-white">
                            Field Scheduling & Queue Dispatch
                        </h2>
                        <p className="text-xs sm:text-sm text-sky-100/80 leading-relaxed">
                            Assign field technicians, manage today's appointment schedule, triage unassigned bookings, and ensure rapid customer response.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => navigate("/settings/service-area")}
                            className="text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer shadow-sm"
                        >
                            <MapPin className="w-3.5 h-3.5 mr-1.5 text-sky-600" />
                            Check Service Radius
                        </Button>
                        <Button 
                            variant="primary" 
                            size="sm" 
                            onClick={() => navigate("/service-requests/new")}
                            className="text-xs bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer shadow-md shadow-sky-500/30"
                        >
                            <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                            + New Booking
                        </Button>
                    </div>
                </div>
            </div>

            {/* Live Dispatch KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border-2 border-amber-500/40 dark:border-amber-500/40 rounded-2xl shadow-xs relative overflow-hidden">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Needs Dispatch
                        </span>
                        <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                            <Zap className="w-4 h-4 fill-current" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight">
                        {unassignedQueue.length} Unassigned
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="text-amber-700 dark:text-amber-300 font-medium">
                            Urgent customer tickets
                        </span>
                        <Link to="/service-requests" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
                            Dispatch Now →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Today's Scheduled</span>
                        <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200/80 dark:border-sky-800">
                            <Calendar className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {todayJobs} Appointments
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-sky-600 dark:text-sky-400 font-semibold">
                            Time-slot commitments
                        </span>
                        <Link to="/jobs" className="text-blue-600 dark:text-blue-400 hover:underline">
                            View Route →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Available Technicians</span>
                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800">
                            <UserCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
                        2 Ready Now
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            2 on active service call
                        </span>
                        <span>4 Total Staff</span>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Active In Progress</span>
                        <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800">
                            <Wrench className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {activeJobs} Field Jobs
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                            Live GPS En-Route / On-Site
                        </span>
                        <Link to="/jobs" className="text-blue-600 dark:text-blue-400 hover:underline">
                            Track All →
                        </Link>
                    </div>
                </Card>
            </div>

            {/* Immediate Dispatch Needed Queue */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                            Immediate Dispatch Queue (Unassigned Requests)
                        </h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-bold border border-amber-300 dark:border-amber-800">
                            Action Required
                        </span>
                    </div>
                    <Link to="/service-requests" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                        View All Requests <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <Card className="overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
                    {unassignedQueue.map((req) => (
                        <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                            <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{req.id}</span>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        req.priority === "URGENT" 
                                            ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800 animate-pulse"
                                            : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800"
                                    }`}>
                                        {req.priority}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-mono">
                                        <Clock className="w-3 h-3 text-slate-400" /> {req.time}
                                    </span>
                                </div>
                                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{req.title}</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">{req.customer}</span>
                                    <span>•</span>
                                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-400" /> {req.location}</span>
                                </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                                <Button 
                                    variant="primary" 
                                    size="sm" 
                                    onClick={() => navigate(`/jobs`)}
                                    className="text-xs bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer shadow-xs flex items-center gap-1.5"
                                >
                                    <Zap className="w-3.5 h-3.5" />
                                    <span>Assign Technician</span>
                                </Button>
                            </div>
                        </div>
                    ))}
                </Card>
            </div>

            {/* Split Grid: Field Technicians Live Availability vs Today's Schedule */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Available Technicians Board */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Technician Dispatch Availability
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                                Live GPS Status
                            </span>
                        </div>
                    </div>

                    <Card className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                        {techniciansAvailable.map((tech) => (
                            <div key={tech.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white">{tech.name}</span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            tech.status === "AVAILABLE"
                                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                                : "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                                        }`}>
                                            {tech.status === "AVAILABLE" ? "🟢 Ready to Dispatch" : "🔵 In Field"}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Zone: {tech.zone}
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                        Skills: {tech.specialty}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <a href={`tel:${tech.phone}`} className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 font-semibold hover:underline bg-sky-50 dark:bg-sky-950/60 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800">
                                        <Phone className="w-3 h-3" /> Call
                                    </a>
                                </div>
                            </div>
                        ))}
                    </Card>
                </div>

                {/* Today's Scheduled Appointments */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Today's Scheduled Appointments
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 font-mono font-semibold">
                                {upcomingJobs.length} Today
                            </span>
                        </div>
                        <Link to="/jobs" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                            Full Calendar <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <Card className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                        {(upcomingJobs || []).slice(0, 4).map((job) => (
                            <div key={job.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                                <div className="space-y-1 min-w-0 pr-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{job.job_number}</span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-semibold">
                                            {job.status}
                                        </span>
                                    </div>
                                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{job.title}</h4>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {job.customer_name} • Tech: {job.technician_name || "Unassigned"}
                                    </p>
                                </div>
                                <Button variant="secondary" size="sm" onClick={() => navigate(`/jobs/${job.id}`)} className="text-xs shrink-0 cursor-pointer">
                                    View Job
                                </Button>
                            </div>
                        ))}
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default DispatcherDashboard;
