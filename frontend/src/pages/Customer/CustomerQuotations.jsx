import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowRight, Calendar, Clock, AlertCircle, RefreshCw, Inbox, ChevronLeft, ChevronRight } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { Button, Loader } from "../../components/ui";

const FILTER_TABS = [
    { key: "", label: "All Quotations" },
    { key: "SENT", label: "Awaiting Approval" },
    { key: "ACCEPTED", label: "Accepted" },
    { key: "CONVERTED", label: "Converted to Job" },
    { key: "REJECTED", label: "Rejected" },
    { key: "EXPIRED", label: "Expired" },
];

function formatCurrency(amount, currency = "INR") {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency === "INR" ? "INR" : currency,
        maximumFractionDigits: 2,
    }).format(val);
}

function formatDate(dt) {
    if (!dt) return null;
    return new Date(dt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export function QuotationStatusBadge({ status, convertedToJobId }) {
    if (convertedToJobId) {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                Converted to Job
            </span>
        );
    }

    const s = String(status || "DRAFT").toUpperCase();
    switch (s) {
        case "SENT":
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />Awaiting Approval
                </span>
            );
        case "ACCEPTED":
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Accepted
                </span>
            );
        case "REJECTED":
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />Rejected
                </span>
            );
        case "EXPIRED":
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />Expired
                </span>
            );
        default:
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />{s}
                </span>
            );
    }
}

function QuotationCard({ quotation, onClick }) {
    const isPending = quotation.status === "SENT" && !quotation.converted_to_job_id;
    const isConverted = !!quotation.converted_to_job_id;

    return (
        <div onClick={onClick}
            className={`group relative p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all duration-200 hover:shadow-xl space-y-3.5 ${isPending
                    ? "bg-white dark:bg-slate-900 border-amber-500/30 hover:border-amber-500/50 hover:bg-white dark:hover:bg-slate-800"
                    : isConverted
                    ? "bg-white dark:bg-slate-900 border-indigo-500/20 hover:border-indigo-500/40 hover:bg-white dark:hover:bg-slate-800"
                    : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                }`}
        >
            {isPending && (<div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-gradient-to-b from-amber-400 to-amber-600" />)}
            {isConverted && (<div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-gradient-to-b from-indigo-400 to-blue-600" />)}
            <div className="flex items-start justify-between gap-3 pl-1">
                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">{quotation.quotation_number}</span>
                        {quotation.request_number && (<span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">← {quotation.request_number}</span>)}
                        {quotation.converted_job_number && (
                            <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-mono bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.2 rounded border border-indigo-200 dark:border-indigo-800/70">Job: {quotation.converted_job_number}</span>
                        )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{quotation.title || quotation.service_name || "Service Estimate"}</p>
                    {quotation.service_name && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{quotation.service_name}</p>
                    )}
                </div>
                <div className="flex-shrink-0 flex flex-col items-end gap-1.5">
                    <QuotationStatusBadge status={quotation.status} convertedToJobId={quotation.converted_to_job_id}/>
                    <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all mt-1" />
                </div>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between pl-1">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span>Issued: {formatDate(quotation.issue_date || quotation.created_at)}</span>
                    </div>
                    {quotation.expiry_date && (
                        <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <Clock className="w-3 h-3" />
                            <span>Expires: {formatDate(quotation.expiry_date)}</span>
                        </div>
                    )}
                </div>
                <div className="text-right">
                    <span className="text-xs text-slate-500 dark:text-slate-400 block font-mono">Total</span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white font-mono">{formatCurrency(quotation.total_amount, quotation.currency)}</span>
                </div>
            </div>
        </div>
    );
}

export const CustomerQuotations = () => {
    const navigate = useNavigate();
    const [quotations, setQuotations] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");

    const loadQuotations = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await customerPortalService.getQuotations({
                page: pagination.page,
                limit: 10,
                status: activeTab || undefined,
                search: searchQuery || undefined,
            });

            setQuotations(res.items || []);
            if (res.pagination) {
                setPagination((prev) => ({
                    ...prev,
                    total: res.pagination.total || 0,
                    totalPages: res.pagination.totalPages || 1,
                    page: res.pagination.page || 1,
                }));
            }
        } catch (err) {
            setError(err.message || "Unable to load quotations. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [pagination.page, activeTab, searchQuery]);

    useEffect(() => {
        loadQuotations();
    }, [loadQuotations]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setSearchQuery(searchInput);
        setPagination((prev) => ({ ...prev, page: 1 }));
    };

    const handleTabChange = (key) => {
        setActiveTab(key);
        setPagination((prev) => ({ ...prev, page: 1 }));
    };

    const pendingCount = quotations.filter(
        (q) => q.status === "SENT" && !q.converted_to_job_id,
    ).length;

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="relative overflow-hidden bg-gradient-to-r from-white via-slate-50 to-indigo-50/70 dark:from-slate-900 dark:via-slate-900/90 dark:to-indigo-950/40 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono">Cost Estimates</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight font-heading">Service Quotations</h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Review, accept, or reject pricing estimates for your requested operations.</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={loadQuotations} disabled={loading}
                        className="self-start sm:self-auto flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-slate-600"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}/>
                        Refresh
                    </Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                    <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono font-bold block">Total</span>
                        <span className="text-lg font-extrabold text-slate-900 dark:text-white font-mono">{pagination.total}</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-amber-500/20">
                        <span className="text-[10px] text-amber-800 dark:text-amber-300 uppercase font-mono font-bold block">Awaiting Review</span>
                        <span className="text-lg font-extrabold text-amber-800 dark:text-amber-300 font-mono">{pendingCount}</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-emerald-500/20">
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-mono font-bold block">Accepted</span>
                        <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">{quotations.filter((q) => q.status === "ACCEPTED").length}</span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-indigo-500/20">
                        <span className="text-[10px] text-indigo-700 dark:text-indigo-300 uppercase font-mono font-bold block">In Progress Jobs</span>
                        <span className="text-lg font-extrabold text-indigo-700 dark:text-indigo-300 font-mono">{quotations.filter((q) => !!q.converted_to_job_id).length}</span>
                    </div>
                </div>
            </div>
            <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                        {FILTER_TABS.map((tab) => (
                            <button key={tab.key} onClick={() => handleTabChange(tab.key)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 ${activeTab === tab.key
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                        : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by quote # or request..."
                            className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </form>
                </div>
            </div>
            {error && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-700 dark:text-rose-300 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1 flex-1">
                        <p className="text-xs font-semibold text-rose-200">{error}</p>
                        <Button variant="outline" size="sm" onClick={loadQuotations} className="text-xs mt-1">Try Again</Button>
                    </div>
                </div>
            )}
            {loading ? (
                <div className="p-12 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                    <Loader size="lg" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading quotations...</p>
                </div>
            ) : quotations.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                    <Inbox className="w-10 h-10 text-slate-600 dark:text-slate-300 mx-auto" />
                    <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">No quotations found</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                        {searchQuery || activeTab
                            ? "No quotations match your current search or filter criteria."
                            : "When a service request requires pricing approval, quotes will appear here."}
                    </p>
                    {(searchQuery || activeTab) && (
                        <Button variant="outline" size="sm"
                            onClick={() => {
                                setSearchInput("");
                                setSearchQuery("");
                                setActiveTab("");
                            }}
                            className="text-xs"
                        >
                            Clear Filters
                        </Button>
                    )}
                </div>
            ) : (
                <div className="space-y-3">
                    {quotations.map((quote) => (
                        <QuotationCard key={quote.id} quotation={quote} onClick={() => navigate(`/customer/quotations/${quote.id}`)}/>
                    ))}
                </div>
            )}
            {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)</span>
                    <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" disabled={pagination.page <= 1}
                            onClick={() =>
                                setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                            }
                            className="p-1.5"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages}
                            onClick={() =>
                                setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                            }
                            className="p-1.5"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomerQuotations;