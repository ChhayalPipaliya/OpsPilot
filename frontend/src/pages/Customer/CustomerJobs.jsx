import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Wrench, Search, ArrowRight, Calendar, User, AlertCircle, RefreshCw, Inbox, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { getJobStatusConfig } from "../../utils/jobStatusConfig";
import { Button, Loader } from "../../components/ui";

const FILTER_TABS = [
    { key: "", label: "All Jobs" },
    { key: "ACTIVE", label: "Active" },
    { key: "COMPLETED", label: "Completed" },
    { key: "CANCELLED", label: "Cancelled" },
];

function formatDateTime(dt) {
    if (!dt) return null;
    const d = new Date(dt);
    return {
        date: d.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
        }),
        time: d.toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
        }),
    };
}

function JobStatusBadge({ status }) {
    const cfg = getJobStatusConfig(status);
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${cfg.bg} ${cfg.color} border ${cfg.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor} ${cfg.pulse ? "animate-pulse" : ""}`}/>{cfg.shortLabel}
        </span>
    );
}

function JobCard({ job, onClick }) {
    const cfg = getJobStatusConfig(job.status);
    const isActive = cfg.isActive;
    const scheduled = formatDateTime(job.scheduled_at);
    const priorityColors = {
        HIGH: "text-red-700 bg-red-50 border-red-200",
        MEDIUM: "text-amber-800 bg-amber-50 border-amber-200",
        LOW: "text-slate-500 bg-slate-100 border-slate-300",
    };
    const priorityClass = priorityColors[(job.priority || "MEDIUM").toUpperCase()] || priorityColors.MEDIUM;

    return (
        <div onClick={onClick}
            className={`group relative p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:shadow-lg space-y-3 ${isActive
                ? "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 hover:border-slate-600 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800"
                : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
            }`}
        >
            {isActive && (
                <div className="absolute left-0 top-4 bottom-4 w-0.5 rounded-full bg-gradient-to-b from-blue-500 to-indigo-500" />
            )}
            <div className="flex items-start justify-between gap-3 pl-1">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">{job.job_number}</span>
                        {job.request_number && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">← {job.request_number}</span>
                        )}
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border font-mono ${priorityClass}`}>
                            {job.priority || "MEDIUM"}
                        </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 truncate">{job.title || job.service_name || "Service Job"}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{job.service_name}</p>
                </div>
                <div className="flex-shrink-0 flex flex-col items-end gap-1.5">
                    <JobStatusBadge status={job.status} />
                    <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
                </div>
            </div>
            <div className="pl-1 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {scheduled && (
                    <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span>{scheduled.date}</span>
                        <span className="text-slate-500 dark:text-slate-400">at</span>
                        <span>{scheduled.time}</span>
                    </div>
                )}
                {job.technician_name && (
                    <div className="flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span className="text-slate-700 dark:text-slate-200 font-medium">{job.technician_name}</span>
                    </div>
                )}
                {!job.technician_name && (
                    <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <User className="w-3 h-3" />
                        <span>Unassigned</span>
                    </div>
                )}
            </div>
        </div>
    );
}

export const CustomerJobs = () => {
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeFilter, setActiveFilter] = useState("");
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [page, setPage] = useState(1);

    const loadJobs = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await customerPortalService.getJobs({
                status: activeFilter,
                search,
                page,
                limit: 10,
            });
            setJobs(result.items || []);
            setPagination(result.pagination || {});
        } catch (err) {
            setError(err.message || "Unable to load jobs. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [activeFilter, search, page]);

    useEffect(() => {
        loadJobs();
    }, [loadJobs]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPage(1);
        setSearch(searchInput.trim());
    };

    const handleFilterChange = (key) => {
        setActiveFilter(key);
        setPage(1);
    };

    const handleClearSearch = () => {
        setSearchInput("");
        setSearch("");
        setPage(1);
    };

    return (
        <div className="space-y-5 mx-auto pb-12">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ChevronLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading flex items-center gap-2">
                            <Wrench className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />My Jobs
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Track your scheduled and ongoing service work</p>
                    </div>
                </div>
                <Button variant="outline" size="sm" onClick={loadJobs} disabled={loading} className="text-xs px-2.5 py-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}/>
                </Button>
            </div>
            <div className="flex gap-1 overflow-x-auto scrollbar-none pb-0.5">
                {FILTER_TABS.map((tab) => (
                    <button key={tab.key} onClick={() => handleFilterChange(tab.key)}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 border ${activeFilter === tab.key
                            ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/20"
                            : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white hover:border-slate-600 dark:hover:border-slate-600"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 dark:text-slate-400 pointer-events-none" />
                    <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by job number, service, or request number…"
                        className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs rounded-xl placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 transition-colors"
                    />
                </div>
                <Button type="submit" variant="outline" size="sm" className="text-xs px-3 py-2 text-slate-700 dark:text-slate-200">Search</Button>
                {search && (
                    <Button type="button" variant="outline" size="sm" onClick={handleClearSearch} className="text-xs px-3 py-2 text-slate-500 dark:text-slate-400">Clear</Button>
                )}
            </form>
            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[280px] space-y-3">
                    <Loader size="lg" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading your jobs…</p>
                </div>
            ) : error ? (
                <div className="bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-3 shadow-xl">
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto"><AlertCircle className="w-5 h-5" /></div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Unable to Load Jobs</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                    <Button variant="outline" size="sm" onClick={loadJobs} className="text-xs mx-auto flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" />Retry
                    </Button>
                </div>
            ) : jobs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center flex flex-col items-center space-y-4 shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                        <Inbox className="w-7 h-7" />
                    </div>
                    <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {search ? "No matching jobs found" : activeFilter ? `No ${activeFilter.toLowerCase()} jobs` : "No Jobs Yet"}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                            {search ? "Try a different search term or clear the search." : activeFilter ? "Jobs matching this status will appear here." : "When a dispatcher creates a job for you, it will appear here. You can also book a new service."}
                        </p>
                    </div>
                    {!activeFilter && !search && (
                        <Button variant="primary" size="sm" onClick={() => navigate("/customer/book")} className="text-xs px-4 py-2 font-semibold flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />Book a Service
                        </Button>
                    )}
                </div>
            ) : (
                <>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {pagination.total || jobs.length} job
                        {(pagination.total || jobs.length) !== 1 ? "s" : ""} found
                        {search && ` matching "${search}"`}
                    </p>
                    <div className="space-y-3">
                        {jobs.map((job) => (
                            <JobCard key={job.id} job={job} onClick={() => navigate(`/customer/jobs/${job.id}`)}/>
                        ))}
                    </div>
                    {pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2">
                            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={!pagination.hasPrev} className="text-xs px-3 py-1.5 flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                <ChevronLeft className="w-3.5 h-3.5" />Previous
                            </Button>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Page {pagination.page} of {pagination.totalPages}</span>
                            <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={!pagination.hasNext} className="text-xs px-3 py-1.5 flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                Next<ChevronRight className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default CustomerJobs;