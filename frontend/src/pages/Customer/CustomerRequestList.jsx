import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, CalendarPlus, Search, Filter, Calendar, ArrowRight, AlertCircle, RefreshCw, ArrowLeft, Inbox } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { Button, Loader } from "../../components/ui";

export const CustomerRequestList = () => {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");

    const fetchRequests = async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (search.trim()) params.search = search.trim();

            const res = await customerPortalService.getRequests(params);
            setRequests(res.items || []);
        } catch (err) {
            setError(err.message || "Unable to load service requests.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, [statusFilter]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchRequests();
    };

    const getStatusBadge = (status) => {
        const s = (status || "NEW").toUpperCase();
        switch (s) {
            case "NEW":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />New Request
                    </span>
                );
            case "SCHEDULED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />Scheduled
                    </span>
                );
            case "CONVERTED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />In Dispatch
                    </span>
                );
            case "COMPLETED":
            case "CLOSED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Completed
                    </span>
                );
            case "CANCELLED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-mono">Cancelled</span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono">{s}</span>
                );
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "Not scheduled";
        try {
            return new Date(dateStr).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
            });
        } catch {
            return dateStr;
        }
    };

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">My Requests</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Track and review all submitted service requests</p>
                    </div>
                </div>
                <Button variant="primary" size="sm" onClick={() => navigate("/customer/book")} className="self-start sm:self-auto text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 shadow-lg shadow-blue-600/20">
                    <CalendarPlus className="w-3.5 h-3.5" />Book a Service
                </Button>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xl flex flex-col sm:flex-row gap-3 items-center justify-between">
                <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search request # or title..."
                        className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                </form>
                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 flex-shrink-0"><Filter className="w-3 h-3" /> Filter:</span>
                    {["", "NEW", "SCHEDULED", "CONVERTED", "CANCELLED"].map((st) => (
                        <button key={st} onClick={() => setStatusFilter(st)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex-shrink-0 ${statusFilter === st
                                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
                            }`}
                        >
                            {st === "" ? "All" : st === "CONVERTED" ? "In Dispatch" : st}
                        </button>
                    ))}
                </div>
            </div>
            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[280px] space-y-3">
                    <Loader size="lg" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading your service requests...</p>
                </div>
            ) : error ? (
                <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-4 shadow-xl">
                    <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto"><AlertCircle className="w-6 h-6" /></div>
                    <div className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Error Loading Requests</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={fetchRequests} className="text-xs flex items-center gap-1.5 mx-auto">
                        <RefreshCw className="w-3.5 h-3.5" />Retry
                    </Button>
                </div>
            ) : requests.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                        <Inbox className="w-7 h-7" />
                    </div>
                    <div className="max-w-md space-y-1.5">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white font-heading">
                            {search || statusFilter ? "No Matching Requests Found" : "No Service Requests Yet"}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {search || statusFilter
                                ? "Try changing or clearing your search filters to view your service requests."
                                : "You have not submitted any service requests yet. When you need diagnostics, maintenance, or repairs, book an appointment."}
                        </p>
                    </div>
                    {search || statusFilter ? (
                        <Button variant="secondary" size="sm" className="text-xs font-semibold px-4 py-2 mt-2"
                            onClick={() => {
                                setSearch("");
                                setStatusFilter("");
                            }}
                        >
                            Clear Filters
                        </Button>
                    ) : (
                        <Button variant="primary" size="sm" onClick={() => navigate("/customer/book")} className="text-xs font-semibold px-5 py-2.5 flex items-center gap-1.5 shadow-lg shadow-blue-600/20 mt-2">
                            <CalendarPlus className="w-3.5 h-3.5" />Book Your First Service
                        </Button>
                    )}
                </div>
            ) : (
                <div className="space-y-3">
                    {requests.map((req) => (
                        <div key={req.id} onClick={() => navigate(`/customer/requests/${req.id}`)}
                            className="group p-4 sm:p-5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-2xl transition-all duration-200 cursor-pointer shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                            <div className="space-y-2 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">{req.request_number}</span>
                                    {getStatusBadge(req.status)}
                                    {req.linked_job_number && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">Job: {req.linked_job_number}</span>
                                    )}
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-700 transition-colors truncate">{req.title}</h3>
                                    {req.description && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">{req.description}</p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1 font-mono">
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />Created: {formatDate(req.created_at)}
                                    </span>
                                    {req.preferred_date && (
                                        <span className="flex items-center gap-1 text-slate-700 dark:text-slate-200">
                                            <Clock className="w-3 h-3 text-blue-700 dark:text-blue-300" />Preferred: {formatDate(req.preferred_date)}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center justify-end sm:justify-center flex-shrink-0">
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 group-hover:border-slate-300 group-hover:text-blue-700 text-slate-500 dark:text-slate-400 transition-colors">
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CustomerRequestList;