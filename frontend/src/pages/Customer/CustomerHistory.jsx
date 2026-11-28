import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { History, Search, ArrowRight, Calendar, User, MapPin, AlertCircle, RefreshCw, FileText, Receipt, ChevronLeft, ChevronRight, Package, ShieldCheck } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { getJobStatusConfig } from "../../utils/jobStatusConfig";
import { Button, Loader } from "../../components/ui";

const FILTER_TABS = [
    { key: "", label: "All History" },
    { key: "COMPLETED", label: "Completed" },
    { key: "CANCELLED", label: "Cancelled" },
];

function formatCurrency(amount, currency = "INR") {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency === "INR" ? "INR" : currency,
        maximumFractionDigits: 2,
    }).format(val);
}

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

function InvoiceMiniBadge({ status }) {
    const s = String(status || "").toUpperCase();
    switch (s) {
        case "PAID":
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Paid
                </span>
            );
        case "PARTIALLY_PAID":
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />Partially Paid
                </span>
            );
        case "PENDING_PAYMENT":
        case "FINALIZED":
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-sky-50 text-sky-700 border border-sky-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />Pending Payment
                </span>
            );
        default:
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />{s}
                </span>
            );
    }
}

function HistoryCard({ item, onClick, onNavigateInvoice, onNavigateRequest }) {
    const isCompleted = item.status === "COMPLETED";
    const completedDate = formatDateTime(item.completed_at || item.updated_at);
    const scheduledDate = formatDateTime(item.scheduled_at);

    return (
        <div onClick={onClick} className="group relative p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-white hover:border-slate-300 transition-all duration-200 cursor-pointer space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-mono text-xs font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 px-2 py-0.5 rounded-lg">{item.job_number}</span>
                    {item.request_number && (
                        <button type="button" className="text-[11px] text-indigo-700 dark:text-indigo-300 hover:text-indigo-700 font-mono hover:underline flex items-center gap-1" title="View Service Request"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onNavigateRequest) onNavigateRequest(item.request_id);
                            }}
                        >
                            ← {item.request_number}
                        </button>
                    )}
                    {(item.business_type_name || item.category_name) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100/90 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">{item.business_type_name || item.category_name}</span>
                    )}
                    {item.service_report_available && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                            <ShieldCheck className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />Report Ready
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                    <JobStatusBadge status={item.status} />
                    <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
                </div>
            </div>
            <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-700 transition-colors">{item.title || item.service_name || "Service Activity"}</h3>
                {item.service_name && item.title !== item.service_name && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.service_name}</p>
                )}
                {item.description && (
                    <p className="text-xs text-slate-500/90 mt-1 line-clamp-2 leading-relaxed">{item.description}</p>
                )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 text-xs text-slate-700 dark:text-slate-200 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
                    <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono block">{isCompleted ? "Completed" : "Service Date"}</span>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate block">{completedDate ? `${completedDate.date}` : scheduledDate ? `${scheduledDate.date}` : "—"}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                    <User className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300 flex-shrink-0" />
                    <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono block">Technician</span>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate block">{item.technician_name || "Unassigned"}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                    <Package className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300 flex-shrink-0" />
                    <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono block">Equipment</span>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate block">{item.asset_name ? `${item.asset_name} ${item.asset_brand ? `(${item.asset_brand})` : ""}` : "General Service"}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                    <MapPin className="w-3.5 h-3.5 text-cyan-700 flex-shrink-0" />
                    <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono block">Location</span>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate block">{item.customer_city || item.customer_address || "On-site"}</span>
                    </div>
                </div>
            </div>
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 flex-wrap">
                {item.invoice_id ? (
                    <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors py-1 cursor-pointer"
                        onClick={(e) => {
                            e.stopPropagation();
                            if (onNavigateInvoice) onNavigateInvoice(item.invoice_id);
                        }}
                    >
                        <Receipt className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300 hover:underline">{item.invoice_number}</span>
                        <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(item.invoice_amount, item.invoice_currency)}</span>
                        <InvoiceMiniBadge status={item.invoice_status} />
                    </div>
                ) : (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">No invoice attached</div>
                )}
                <div className="flex items-center gap-2 ml-auto">
                    <Button variant="outline" size="sm" className="text-xs px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:border-slate-600"
                        onClick={(e) => {
                            e.stopPropagation();
                            onClick();
                        }}
                    >
                        View Details
                    </Button>
                </div>
            </div>
        </div>
    );
}

export const CustomerHistory = () => {
    const navigate = useNavigate();
    const [history, setHistory] = useState([]);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeFilter, setActiveFilter] = useState("");
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [page, setPage] = useState(1);

    const loadHistory = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await customerPortalService.getHistory({
                status: activeFilter,
                search,
                page,
                limit: 10,
            });
            setHistory(result.items || []);
            setPagination(result.pagination || {});
        } catch (err) {
            setError(err.message || "Unable to load service history. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [activeFilter, search, page]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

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
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ChevronLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading flex items-center gap-2">
                            <History className="w-5 h-5 text-indigo-700 dark:text-indigo-300" />Service History
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Complete chronological record of all past services and maintenance</p>
                    </div>
                </div>
                <Button variant="outline" size="sm" onClick={loadHistory} disabled={loading} className="text-xs px-2.5 py-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white" title="Refresh history">
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </Button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="flex gap-1 overflow-x-auto scrollbar-none pb-0.5">
                    {FILTER_TABS.map((tab) => (
                        <button key={tab.key} onClick={() => handleFilterChange(tab.key)}
                            className={`flex-shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 border ${
                                activeFilter === tab.key
                                    ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/20"
                                    : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white hover:border-slate-600 dark:hover:border-slate-600"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-auto sm:min-w-[280px]">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 dark:text-slate-400 pointer-events-none" />
                        <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by job number, service, or request…"
                            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs rounded-xl placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 transition-colors"
                        />
                    </div>
                    <Button type="submit" variant="outline" size="sm" className="text-xs px-3 py-2 text-slate-700 dark:text-slate-200">Search</Button>
                    {search && (
                        <Button type="button" variant="outline" size="sm" onClick={handleClearSearch} className="text-xs px-3 py-2 text-slate-500 dark:text-slate-400">Clear</Button>
                    )}
                </form>
            </div>
            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[300px] space-y-3">
                    <Loader size="lg" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading your service history…</p>
                </div>
            ) : error ? (
                <div className="bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-3 shadow-xl">
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Unable to Load Service History</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                    <Button variant="outline" size="sm" onClick={loadHistory} className="text-xs mx-auto flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" />Retry
                    </Button>
                </div>
            ) : history.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 sm:p-14 text-center flex flex-col items-center space-y-4 shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shadow-lg shadow-indigo-500/5">
                        <History className="w-7 h-7" />
                    </div>
                    <div className="max-w-md space-y-1.5">
                        <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            {search
                                ? "No matching history found"
                                : activeFilter
                                  ? `No ${activeFilter.toLowerCase()} service history`
                                  : "No Past Services Yet"}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {search
                                ? "Try a different search query or clear your filter parameters."
                                : activeFilter
                                  ? "Service records matching this filter will be catalogued here."
                                  : "When your service jobs are completed or closed, full historical records, technician notes, invoices, and reports will appear here."}
                        </p>
                    </div>
                    {!activeFilter && !search ? (
                        <div className="pt-2">
                            <Button variant="primary" size="sm" onClick={() => navigate("/customer/book")} className="text-xs px-4 py-2 font-semibold flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" />Book a Service
                            </Button>
                        </div>
                    ) : (
                        <div className="pt-2">
                            <Button variant="secondary" size="sm" className="text-xs px-4 py-2"
                                onClick={() => {
                                    handleClearSearch();
                                    handleFilterChange("");
                                }}
                            >
                                Reset Filters
                            </Button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        <span>
                            {pagination.total || history.length} service record
                            {(pagination.total || history.length) !== 1 ? "s" : ""} in history
                            {search && ` matching "${search}"`}
                        </span>
                        {pagination.totalPages > 1 && (
                            <span>Page {pagination.page} of {pagination.totalPages}</span>
                        )}
                    </div>
                    <div className="space-y-3">
                        {history.map((item) => (
                            <HistoryCard key={item.id} item={item} onClick={() => navigate(`/customer/jobs/${item.id}`)} onNavigateInvoice={(invId) => navigate(`/customer/invoices/${invId}`)} onNavigateRequest={(reqId) => navigate(`/customer/requests/${reqId}`)}/>
                        ))}
                    </div>
                    {pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between pt-3">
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

export default CustomerHistory;