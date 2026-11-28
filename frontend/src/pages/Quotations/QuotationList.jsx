import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FileSpreadsheet, PlusCircle, Search, Filter, CheckCircle2, Clock, XCircle, Send, Eye, Wrench, AlertCircle, Calendar } from "lucide-react";
import { quotationService } from "../../services/quotationService";
import { Button } from "../../components/ui/Button";
import { Loader } from "../../components/ui";

export const QuotationList = () => {
    const [quotations, setQuotations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("");
    const [search, setSearch] = useState("");
    const [pagination, setPagination] = useState({
        page: 1,
        totalPages: 1,
        total: 0,
    });
    const navigate = useNavigate();

    const fetchQuotations = async () => {
        try {
            setLoading(true);
            const res = await quotationService.listQuotations({
                status: statusFilter || undefined,
                search: search || undefined,
                page: pagination.page,
                limit: 15,
            });

            const data = res?.data?.data || res?.data || [];
            setQuotations(Array.isArray(data) ? data : []);
            if (res?.data?.pagination) {
                setPagination(res.data.pagination);
            }
        } catch (err) {
            console.error("Failed to load quotations:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQuotations();
    }, [statusFilter, pagination.page]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPagination((prev) => ({ ...prev, page: 1 }));
        fetchQuotations();
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "DRAFT":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 rounded-full">
                        <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" />Draft
                    </span>
                );
            case "SENT":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 px-2.5 py-0.5 rounded-full">
                        <Send className="w-3 h-3" />Pending Approval
                    </span>
                );
            case "ACCEPTED":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />Accepted
                    </span>
                );
            case "REJECTED":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 px-2.5 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3" />Rejected
                    </span>
                );
            case "EXPIRED":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-0.5 rounded-full">
                        <AlertCircle className="w-3 h-3" />Expired
                    </span>
                );
            default:
                return (
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{status}</span>
                );
        }
    };

    const draftCount = quotations.filter((q) => q.status === "DRAFT").length;
    const sentCount = quotations.filter((q) => q.status === "SENT").length;
    const acceptedCount = quotations.filter((q) => q.status === "ACCEPTED").length;
    const totalValue = quotations.reduce((acc, q) => acc + (parseFloat(q.total_amount) || 0), 0);

    return (
        <div className="space-y-4 mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                            <FileSpreadsheet className="w-6 h-6" />
                        </span>
                        <div>
                            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Quotations & Estimates</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Create, send, approve estimates and convert them into jobs and invoices.</p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="primary" onClick={() => navigate("/quotations/new")} className="flex items-center gap-2 shadow-lg shadow-blue-600/20">
                        <PlusCircle className="w-4 h-4" />New Estimate
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Estimates</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">{pagination.total || quotations.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300 uppercase tracking-wider">Pending Review</div>
                    <div className="text-xl font-bold text-amber-800 dark:text-amber-300 mt-1">{sentCount}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">Accepted Quotes</div>
                    <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{acceptedCount}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300 uppercase tracking-wider">Total Quoted Pipeline</div>
                    <div className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-1">
                        ₹{totalValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                    <input type="text" placeholder="Search by quote #, title, or customer..." value={search} onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                </form>
                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0 pl-1">
                        <Filter className="w-3.5 h-3.5" /> Status:
                    </span>
                    {["", "DRAFT", "SENT", "ACCEPTED", "REJECTED"].map((st) => (
                        <button key={st}
                            onClick={() => {
                                setStatusFilter(st);
                                setPagination((prev) => ({ ...prev, page: 1 }));
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer ${statusFilter === st
                                ? "bg-blue-600 text-white shadow-sm shadow-blue-500/30"
                                : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
                            }`}
                        >
                            {st === "" ? "All" : st === "SENT" ? "Pending Approval" : st.charAt(0) + st.slice(1).toLowerCase()}
                        </button>
                    ))}
                </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                {loading ? (
                    <div className="py-12 flex flex-col items-center justify-center">
                        <Loader size="lg" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 mt-3">Loading quotations...</span>
                    </div>
                ) : quotations.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                        <FileSpreadsheet className="w-12 h-12 text-slate-600 dark:text-slate-300 mx-auto" />
                        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">No quotations found</div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                            {statusFilter || search ? "No quotations match your current filter parameters." : "Create your first estimate to start quoting customers with transparent pricing."}
                        </p>
                        <Button variant="primary" size="sm" onClick={() => navigate("/quotations/new")} className="mt-2 text-xs">
                            <PlusCircle className="w-3.5 h-3.5 mr-1" />Create Estimate
                        </Button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-semibold tracking-wider uppercase text-[10px]">
                                    <th className="py-3 px-4">Quote Number</th>
                                    <th className="py-3 px-4">Title & Customer</th>
                                    <th className="py-3 px-4">Linked Request / Job</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4">Grand Total</th>
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                                {quotations.map((q) => (
                                    <tr key={q.id}  className="hover:bg-slate-850/40 transition-colors cursor-pointer group" onClick={() => navigate(`/quotations/${q.id}`)}>
                                        <td className="py-4 px-4 font-mono font-bold text-blue-700 dark:text-blue-300 group-hover:text-blue-700">{q.quotation_number}</td>
                                        <td className="py-4 px-4">
                                            <div className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-200 transition-colors">{q.title}</div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                {q.customer_name}{" "}
                                                {q.customer_phone ? `• ${q.customer_phone}` : ""}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4">
                                            {q.request_number ? (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded">
                                                    Req: {q.request_number}
                                                </span>
                                            ) : q.job_number ? (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded">
                                                    <Wrench className="w-3 h-3" /> Job: {q.job_number}
                                                </span>
                                            ) : (
                                                <span className="text-slate-600 dark:text-slate-300 text-[11px]">—</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-4">{getStatusBadge(q.status)}</td>
                                        <td className="py-4 px-4 font-bold text-slate-900 dark:text-white font-mono">
                                            ₹{parseFloat(q.total_amount).toLocaleString("en-IN", {
                                                minimumFractionDigits: 2,
                                            })}
                                        </td>
                                        <td className="py-4 px-4 text-slate-500 dark:text-slate-400">
                                            <div className="flex items-center gap-1 text-[11px]">
                                                <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                                {new Date(q.created_at).toLocaleDateString()}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-2">
                                                <Button variant="secondary" size="sm" onClick={() => navigate(`/quotations/${q.id}`)} className="h-7 text-[11px] px-2.5">
                                                    <Eye className="w-3.5 h-3.5 mr-1" />View
                                                </Button>
                                                {q.status === "ACCEPTED" && !q.converted_to_job_id && (
                                                    <Button variant="outline" size="sm" className="h-7 text-[11px] px-2.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                                                        onClick={() =>
                                                            navigate(`/quotations/${q.id}?convert=job`)
                                                        }
                                                    >
                                                        <Wrench className="w-3 h-3 mr-1" />Job
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {pagination.totalPages > 1 && (
                    <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Showing {quotations.length} of {pagination.total} quotations</span>
                        <div className="flex gap-2">
                            <Button variant="secondary" size="sm" disabled={pagination.page <= 1}
                                onClick={() =>
                                    setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                                }
                            >
                                Previous
                            </Button>
                            <span className="px-3 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-200">{pagination.page} / {pagination.totalPages}</span>
                            <Button variant="secondary" size="sm" disabled={pagination.page >= pagination.totalPages}
                                onClick={() =>
                                    setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                                }
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default QuotationList;