import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Wrench, Search, Plus, Calendar, ChevronRight, Clock } from "lucide-react";
import { Card, Button, Loader, Alert } from "../../components/ui";
import { StatusBadge, PriorityBadge, Pagination, ScheduleJobModal } from "../../components/operations";
import jobService from "../../services/jobService";

const STATUS_TABS = [
    { key: "", label: "All Jobs" },
    { key: "SCHEDULED", label: "Scheduled" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "COMPLETED", label: "Completed" },
    { key: "CANCELLED", label: "Cancelled" },
];

export const JobList = () => {
    const navigate = useNavigate();

    const [jobs, setJobs] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
    });
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [selectedJob, setSelectedJob] = useState(null);
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

    useEffect(() => {
        fetchJobs(1, search, statusFilter);
    }, [statusFilter]);

    const fetchJobs = async (
        page = 1,
        searchQuery = search,
        status = statusFilter,
    ) => {
        try {
            setLoading(true);
            setError(null);
            const res = await jobService.listJobs({
                page,
                limit: 10,
                search: searchQuery,
                status,
            });

            const items = Array.isArray(res.data)
                ? res.data
                : Array.isArray(res.data?.data)
                    ? res.data.data
                    : Array.isArray(res.data?.items)
                        ? res.data.items
                        : Array.isArray(res.data?.jobs)
                            ? res.data.jobs
                            : Array.isArray(res.items)
                                ? res.items
                                : [];

            setJobs(items);
            const pag = res.data?.pagination || res.pagination;
            if (pag) {
                setPagination(pag);
            }
        } catch (err) {
            setError(err.message || "Failed to load dispatched jobs.");
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchJobs(1, search, statusFilter);
    };

    const handlePageChange = (newPage) => {
        fetchJobs(newPage, search, statusFilter);
    };

    const handleJobScheduled = () => {
        fetchJobs(pagination.page, search, statusFilter);
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                        <Wrench className="w-6 h-6 text-blue-700 dark:text-blue-300" />Field Dispatch & Jobs
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1"> Real-time technician assignments, scheduled dispatches, and field execution tracking.</p>
                </div>
                <Button variant="secondary" onClick={() => navigate("/service-requests/new")} className="text-xs">
                    <Plus className="w-4 h-4 mr-1.5 text-blue-700 dark:text-blue-300" />Intake Service Request
                </Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    {STATUS_TABS.map((tab) => (
                        <button key={tab.key} onClick={() => setStatusFilter(tab.key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition shrink-0 ${statusFilter === tab.key
                                ? "bg-blue-600 text-white"
                                : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job #, customer, technician..."
                            className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                        />
                    </div>
                    <Button type="button" variant="secondary" size="sm" onClick={() => fetchJobs(1, search, statusFilter)} className="text-xs">Search</Button>
                </form>
            </div>
            {loading ? (
                <div className="py-10 flex flex-col items-center justify-center space-y-2">
                    <Loader size="md" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading jobs...</p>
                </div>
            ) : jobs.length === 0 ? (
                <Card className="p-12 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                    <Wrench className="w-10 h-10 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                    <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">No jobs found</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {search || statusFilter ? "Try clearing your filters." : "Convert a service request to schedule a dispatch."}
                    </p>
                </Card>
            ) : (
                <div className="space-y-2.5">
                    {jobs.map((job) => (
                        <Card key={job.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 transition">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-1.5 flex-1 cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">{job.job_number}</span>
                                        <StatusBadge status={job.status} />
                                        <PriorityBadge priority={job.priority} />
                                        {job.scheduled_at && (
                                            <span className="text-xs text-purple-700 flex items-center gap-1 font-mono">
                                                <Clock className="w-3 h-3" />
                                                {new Date(job.scheduled_at).toLocaleString([], {
                                                    dateStyle: "short",
                                                    timeStyle: "short",
                                                })}
                                            </span>
                                        )}
                                    </div>
                                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:text-blue-700 transition">{job.title || job.service_name}</h3>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                        <span>👤{" "}
                                            <strong className="text-slate-700 dark:text-slate-200">{job.customer_name}</strong>
                                        </span>
                                        {job.technician_name ? (
                                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">🔧 {job.technician_name}</span>
                                        ) : (
                                            <span className="text-amber-800 dark:text-amber-300">⚠️ Unassigned Tech</span>
                                        )}
                                        {job.customer_city && (
                                            <span className="text-slate-500 dark:text-slate-400">📍 {job.customer_city}</span>
                                        )}
                                        {job.request_number && (
                                            <span className="text-slate-500 dark:text-slate-400 font-mono">Ref: {job.request_number}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                    <Button variant="outline" size="sm" className="text-xs"
                                        onClick={() => {
                                            setSelectedJob(job);
                                            setIsScheduleModalOpen(true);
                                        }}
                                    >
                                        <Calendar className="w-3.5 h-3.5 mr-1" />Schedule
                                    </Button>
                                    <Button variant="secondary" size="sm" onClick={() => navigate(`/jobs/${job.id}`)} className="text-xs">
                                        Details<ChevronRight className="w-3.5 h-3.5 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                    <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} totalItems={pagination.total} pageSize={pagination.limit} onPageChange={handlePageChange}/>
                </div>
            )}
            <ScheduleJobModal
                isOpen={isScheduleModalOpen}
                onClose={() => {
                    setIsScheduleModalOpen(false);
                    setSelectedJob(null);
                }}
                job={selectedJob}
                onSaved={handleJobScheduled}
            />
        </div>
    );
};

export default JobList;
