import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, Search, Plus, ChevronRight, Wrench } from "lucide-react";
import { Card, Button, Loader, Alert } from "../../components/ui";
import { StatusBadge, PriorityBadge, Pagination, ConvertRequestModal } from "../../components/operations";
import serviceRequestService from "../../services/serviceRequestService";

const STATUS_TABS = [
    { key: "", label: "All Requests" },
    { key: "NEW", label: "New" },
    { key: "PENDING", label: "Pending" },
    { key: "CONVERTED", label: "Converted" },
    { key: "CANCELLED", label: "Cancelled" },
];

export const ServiceRequestList = () => {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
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
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);

    useEffect(() => {
        fetchRequests(1, search, statusFilter);
    }, [statusFilter]);

    const fetchRequests = async (
        page = 1,
        searchQuery = search,
        status = statusFilter,
    ) => {
        try {
            setLoading(true);
            setError(null);
            const res = await serviceRequestService.listRequests({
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
                        : Array.isArray(res.data?.requests)
                            ? res.data.requests
                            : Array.isArray(res.items)
                                ? res.items
                                : [];

            setRequests(items);
            const pag = res.data?.pagination || res.pagination;
            if (pag) {
                setPagination(pag);
            }
        } catch (err) {
            setError(err.message || "Failed to load service requests.");
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchRequests(1, search, statusFilter);
    };

    const handlePageChange = (newPage) => {
        fetchRequests(newPage, search, statusFilter);
    };

    const handleConverted = (job) => {
        fetchRequests(pagination.page, search, statusFilter);
        navigate(`/jobs/${job.id}`);
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                        <Activity className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />Service Requests
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Inbound customer service requests, fault reports, and job conversion pipeline.</p>
                </div>
                <Button variant="primary" onClick={() => navigate("/service-requests/new")} className="text-xs">
                    <Plus className="w-4 h-4 mr-1.5" />New Request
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
                        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search request #, customer, title..."
                            className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 pl-10 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                        />
                    </div>
                    <Button type="button" variant="secondary" size="sm" onClick={() => fetchRequests(1, search, statusFilter)} className="text-xs">Search</Button>
                </form>
            </div>
            {loading ? (
                <div className="py-10 flex flex-col items-center justify-center space-y-2">
                    <Loader size="md" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading service requests...</p>
                </div>
            ) : requests.length === 0 ? (
                <Card className="p-12 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                    <Activity className="w-10 h-10 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                    <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">No requests found</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {search || statusFilter ? "Try clearing your filters." : "Intake a new request to track service dispatch."}
                    </p>
                    <Button variant="primary" size="sm" onClick={() => navigate("/service-requests/new")} className="mt-4 text-xs">Create First Request</Button>
                </Card>
            ) : (
                <div className="space-y-2.5">
                    {requests.map((req) => (
                        <Card key={req.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 transition">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-1.5 flex-1 cursor-pointer" onClick={() => navigate(`/service-requests/${req.id}`)}>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">{req.request_number}</span>
                                        <StatusBadge status={req.status} />
                                        <PriorityBadge priority={req.priority} />
                                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono hidden sm:inline">{new Date(req.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:text-blue-700 transition">{req.title}</h3>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                        <span>👤{" "}<strong className="text-slate-700 dark:text-slate-200">{req.customer_name}</strong></span>
                                        <span>🛠️ {req.service_name}</span>
                                        {req.asset_name && (
                                            <span className="text-slate-500 dark:text-slate-400">
                                                📦 {req.asset_name}{" "}
                                                {req.asset_brand ? `(${req.asset_brand})` : ""}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                    {req.status === "CONVERTED" ? (
                                        <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${req.linked_job_id}`)} className="text-xs border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10">
                                            <Wrench className="w-3.5 h-3.5 mr-1" />View Job ({req.linked_job_number})
                                        </Button>
                                    ) : req.status === "NEW" || req.status === "PENDING" ? (
                                        <Button variant="primary" size="sm" className="text-xs"
                                            onClick={() => {
                                                setSelectedRequest(req);
                                                setIsConvertModalOpen(true);
                                            }}
                                        >
                                            <Wrench className="w-3.5 h-3.5 mr-1" />Convert to Job
                                        </Button>
                                    ) : null}
                                    <Button variant="secondary" size="sm" onClick={() => navigate(`/service-requests/${req.id}`)} className="text-xs">Details
                                        <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                    <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} totalItems={pagination.total} pageSize={pagination.limit} onPageChange={handlePageChange}/>
                </div>
            )}
            <ConvertRequestModal
                isOpen={isConvertModalOpen}
                onClose={() => {
                    setIsConvertModalOpen(false);
                    setSelectedRequest(null);
                }}
                request={selectedRequest}
                onConverted={handleConverted}
            />
        </div>
    );
};

export default ServiceRequestList;