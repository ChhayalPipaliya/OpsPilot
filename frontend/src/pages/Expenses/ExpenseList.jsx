import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { Receipt, Plus, Filter, Calendar, CheckCircle2, XCircle, Clock, Download, Eye, AlertCircle, FileText, ChevronRight, TrendingUp, ArrowUpDown, User, RefreshCw, Paperclip, DollarSign, Layers, Sparkles} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { expenseService } from "../../services/expenseService";
import { Button, Badge, Alert, Loader, Modal } from "../../components/ui";

export const ExpenseList = () => {
    const { user } = useAuth();
    const isAdmin = ["OWNER", "ADMIN", "ACCOUNTANT"].includes(user?.role);

    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [statusFilter, setStatusFilter] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 15,
        total: 0,
        totalPages: 1,
    });
    const [rejectModalOpen, setRejectModalOpen] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [rejectionReason, setRejectionReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState(null);

    const fetchExpenses = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await expenseService.listExpenses({
                status: statusFilter,
                categoryId: categoryFilter,
                from,
                to,
                page,
                limit: 15,
            });

            const items = res?.data || res?.items || [];
            setExpenses(items);

            if (res?.meta) {
                setPagination((prev) => ({
                    ...prev,
                    total: res.meta.total || items.length,
                    totalPages: res.meta.totalPages || 1,
                }));
            }
        } catch (err) {
            setError( err.response?.data?.message || "Failed to load expenses. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [statusFilter, categoryFilter, from, to, page]);

    const fetchCategories = async () => {
        try {
            const res = await expenseService.getCategories();
            const cats = res?.data || res || [];
            setCategories(Array.isArray(cats) ? cats : []);
        } catch (err) {
            console.error("Failed to load expense categories:", err);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    useEffect(() => {
        fetchExpenses();
    }, [fetchExpenses]);

    const stats = useMemo(() => {
        let pendingCount = 0;
        let pendingAmount = 0;
        let approvedAmount = 0;
        let totalAmount = 0;

        expenses.forEach((e) => {
            const amt = parseFloat(e.amount) || 0;
            totalAmount += amt;
            if (e.status === "PENDING") {
                pendingCount += 1;
                pendingAmount += amt;
            } else if (e.status === "APPROVED") {
                approvedAmount += amt;
            }
        });

        return {
            totalCount: pagination.total || expenses.length,
            pendingCount,
            pendingAmount,
            approvedAmount,
            totalAmount,
        };
    }, [expenses, pagination.total]);

    const handleApprove = async (expense) => {
        if (
            !window.confirm(`Are you sure you want to approve this expense of ₹${parseFloat(expense.amount).toFixed(2)}?`)
        ) {
            return;
        }

        try {
            setActionLoading(true);
            await expenseService.approveExpense(expense.id);
            setSuccessMessage("Expense approved successfully.");
            fetchExpenses();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to approve expense.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleOpenReject = (expense) => {
        setSelectedExpense(expense);
        setRejectionReason("");
        setRejectModalOpen(true);
    };

    const handleConfirmReject = async (e) => {
        e.preventDefault();
        if (!rejectionReason.trim()) {
            setError("Rejection reason is required.");
            return;
        }

        try {
            setActionLoading(true);
            await expenseService.rejectExpense(selectedExpense.id, {
                rejectionReason: rejectionReason.trim(),
            });
            setRejectModalOpen(false);
            setSelectedExpense(null);
            setRejectionReason("");
            setSuccessMessage("Expense rejected successfully.");
            fetchExpenses();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to reject expense.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDownloadSummaryCsv = async () => {
        try {
            const blob = await expenseService.getExpenseSummary({
                from,
                to,
                format: "csv",
            });
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `expenses-summary-${Date.now()}.csv`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError("Failed to export expenses CSV.");
        }
    };

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center shadow-lg shadow-violet-500/5">
                            <Receipt className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-heading">Expense Management</h1>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                                {isAdmin ? "Audit and disburse field service technician expense claims, fuel, parts & tooling" : "Track and review your submitted field service expenses"}
                            </p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                    <button type="button" onClick={fetchExpenses} disabled={loading}
                        className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 text-xs font-medium flex items-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-violet-700" : ""}`} />
                        Refresh
                    </button>
                    {isAdmin && (
                        <>
                            <button type="button" onClick={handleDownloadSummaryCsv}
                                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 text-xs font-medium flex items-center gap-2 transition-all shadow-sm cursor-pointer"
                            >
                                <Download className="w-3.5 h-3.5" />
                                Export CSV
                            </button>
                            <Link to="/expenses/summary">
                                <button type="button" className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-violet-600/20 transition-all cursor-pointer">
                                    <TrendingUp className="w-3.5 h-3.5" />
                                    Financial Summary
                                </button>
                            </Link>
                        </>
                    )}
                </div>
            </div>
            {error && (
                <Alert variant="danger" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMessage && (
                <Alert variant="success" onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex items-center justify-between backdrop-blur-sm">
                    <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Claims</div>
                        <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{stats.totalCount}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Across all categories</div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shadow-sm">
                        <Receipt className="w-5 h-5" />
                    </div>
                </div>
                <div className={`border rounded-2xl p-4 shadow-xl flex items-center justify-between backdrop-blur-sm transition-all ${stats.pendingCount > 0 ? "bg-amber-50 border-amber-200" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800" }`}>
                    <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span>Pending Audit</span>
                            {stats.pendingCount > 0 && (
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                            )}
                        </div>
                        <div className={`text-2xl font-extrabold mt-1 ${stats.pendingCount > 0 ? "text-amber-800" : "text-slate-900 dark:text-white" }`}>
                            {stats.pendingCount}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            ₹{stats.pendingAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })} pending sign-off
                        </div>
                    </div>
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-sm ${stats.pendingCount > 0 ? "bg-amber-500/20 border border-amber-500/30 text-amber-300" : "bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400" }`}>
                        <Clock className="w-5 h-5" />
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex items-center justify-between backdrop-blur-sm">
                    <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Approved Claims</div>
                        <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
                            ₹{stats.approvedAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Verified field reimbursements</div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-sm">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-3.5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                        {[
                            { label: "All Statuses", val: "" },
                            { label: "Pending", val: "PENDING" },
                            { label: "Approved", val: "APPROVED" },
                            { label: "Rejected", val: "REJECTED" },
                        ].map((s) => (
                            <button key={s.val} type="button"
                                onClick={() => {
                                    setStatusFilter(s.val);
                                    setPage(1);
                                }}
                                className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${statusFilter === s.val
                                    ? "bg-violet-600/25 text-violet-300 border border-violet-500/30 shadow-xs font-semibold" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                    {categories.length > 0 && (
                        <select value={categoryFilter} className="text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 cursor-pointer"
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">All Categories</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    )}
                </div>
                <div className="flex items-center gap-2 text-xs flex-wrap">
                    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        <span className="font-medium">Date:</span>
                    </div>
                    <input type="date" value={from} className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl outline-none text-xs focus:border-violet-500 transition-colors"
                        onChange={(e) => {
                            setFrom(e.target.value);
                            setPage(1);
                        }}
                    />
                    <span className="text-slate-500 dark:text-slate-400">to</span>
                    <input type="date" value={to} className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl outline-none text-xs focus:border-violet-500 transition-colors"
                        onChange={(e) => {
                            setTo(e.target.value);
                            setPage(1);
                        }}
                    />
                    {(from || to || statusFilter || categoryFilter) && (
                        <button type="button" className="text-violet-700 dark:text-violet-300 hover:text-violet-700 text-xs font-medium underline ml-1 cursor-pointer transition-colors"
                            onClick={() => {
                                setFrom("");
                                setTo("");
                                setStatusFilter("");
                                setCategoryFilter("");
                                setPage(1);
                            }}
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden backdrop-blur-sm">
                {loading ? (
                    <div className="py-24 flex flex-col justify-center items-center">
                        <Loader size="lg" />
                        <span className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">Fetching expense records...</span>
                    </div>
                ) : expenses.length === 0 ? (
                    <div className="py-12 text-center px-4">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
                            <Receipt className="w-7 h-7" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">No expenses found</h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 leading-relaxed">
                            {statusFilter || categoryFilter || from ? "No expense claims match your active filter criteria. Try resetting filters." : "Field service expenses will appear here once submitted by technicians during active jobs."}
                        </p>
                        {(statusFilter || categoryFilter || from) && (
                            <button className="mt-4 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium transition-colors" type="button"
                                onClick={() => {
                                    setFrom("");
                                    setTo("");
                                    setStatusFilter("");
                                    setCategoryFilter("");
                                    setPage(1);
                                }}
                            >
                                Clear all filters
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
                            <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                <tr>
                                    <th className="py-3.5 px-4">Date</th>
                                    {isAdmin && <th className="py-3.5 px-4">Technician</th>}
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Description</th>
                                    <th className="py-3.5 px-4">Receipt / Proof</th>
                                    <th className="py-3.5 px-4 text-right">Amount</th>
                                    <th className="py-3.5 px-4 text-center">Status</th>
                                    {isAdmin && (
                                        <th className="py-3.5 px-4 text-right">Actions</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {expenses.map((expense) => {
                                    const amountNum = parseFloat(expense.amount) || 0;
                                    const isPending = expense.status === "PENDING";
                                    const isApproved = expense.status === "APPROVED";
                                    const isRejected = expense.status === "REJECTED";

                                    return (
                                        <tr key={expense.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <div className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
                                                    {new Date(
                                                        expense.expenseDate || expense.expense_date,
                                                    ).toLocaleDateString()}
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                                    {new Date(
                                                        expense.createdAt || expense.created_at,
                                                    ).toLocaleTimeString([], {
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })}
                                                </div>
                                            </td>
                                            {isAdmin && (
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 flex items-center justify-center font-bold text-xs shrink-0">
                                                            {(expense.technicianName || expense.technician_name || "T")[0]}
                                                        </div>
                                                        <div>
                                                            <div className="font-medium text-slate-900 dark:text-white text-xs">{expense.technicianName || expense.technician_name || "Technician"}</div>
                                                            {expense.jobTitle && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Job: {expense.jobTitle}</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                            )}
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100/90 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                                    {expense.categoryName || expense.category_name || "General"}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 max-w-xs">
                                                <p className="text-slate-800 dark:text-slate-100 text-xs leading-relaxed line-clamp-2">{expense.description || "—"}</p>
                                                {isRejected && expense.rejectionReason && (
                                                    <div className="mt-1.5 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 p-2 rounded-xl border border-rose-200 dark:border-rose-800/70">
                                                        <span className="font-semibold text-rose-700 dark:text-rose-300">Rejection note:</span>{" "}
                                                        {expense.rejectionReason}
                                                    </div>
                                                )}
                                                {isApproved && expense.approvedBy && (
                                                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                                        Approved on{" "}
                                                        {new Date(
                                                            expense.approvedAt || expense.approved_at,
                                                        ).toLocaleDateString()}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                {expense.receiptMediaUrl ||
                                                    expense.receipt_media_url ? (
                                                    <button type="button" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/30 transition-all cursor-pointer"
                                                        onClick={() =>
                                                            setReceiptPreviewUrl( expense.receiptMediaUrl || expense.receipt_media_url)
                                                        }
                                                    >
                                                        <Paperclip className="w-3.5 h-3.5" />
                                                        View Receipt
                                                    </button>
                                                ) : (
                                                    <div className="text-[11px] text-amber-800/90 bg-amber-50 dark:bg-amber-950/50 px-2 py-1 rounded-lg border border-amber-200 dark:border-amber-800/70">
                                                        <span className="font-medium">No receipt:</span>{" "}
                                                        {expense.noReceiptReason || expense.no_receipt_reason || "Not provided"}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white text-sm whitespace-nowrap">
                                                ₹{amountNum.toFixed(2)}
                                            </td>
                                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                {isPending && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 border border-amber-500/30 text-amber-300">
                                                        <Clock className="w-3 h-3" /> Pending
                                                    </span>
                                                )}
                                                {isApproved && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                                                        <CheckCircle2 className="w-3 h-3" /> Approved
                                                    </span>
                                                )}
                                                {isRejected && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-300">
                                                        <XCircle className="w-3 h-3" /> Rejected
                                                    </span>
                                                )}
                                            </td>
                                            {isAdmin && (
                                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                    {isPending ? (
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button type="button" disabled={actionLoading} onClick={() => handleApprove(expense)} title="Approve expense"
                                                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/70 transition-all cursor-pointer"
                                                            >
                                                                Approve
                                                            </button>
                                                            <button type="button" disabled={actionLoading} onClick={() => handleOpenReject(expense)} title="Reject expense"
                                                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 border border-rose-200 dark:border-rose-800/70 transition-all cursor-pointer"
                                                            >
                                                                Reject
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Processed</span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} claims total)
                        </span>
                        <div className="flex gap-1.5">
                            <Button variant="secondary" size="sm" disabled={pagination.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                                Previous
                            </Button>
                            <Button variant="secondary" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </div>
            <Modal isOpen={rejectModalOpen} title="Reject Expense Submission"
                onClose={() => {
                    if (!actionLoading) {
                        setRejectModalOpen(false);
                        setSelectedExpense(null);
                    }
                }}
            >
                <form onSubmit={handleConfirmReject} className="space-y-4">
                    <p className="text-sm text-slate-700 dark:text-slate-200">
                        Please provide a mandatory reason for rejecting this expense claim of{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                            ₹{selectedExpense ? parseFloat(selectedExpense.amount).toFixed(2) : "0.00"}
                        </span>
                        . The technician will receive this reason in their notification inbox.
                    </p>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                            Rejection Reason *
                        </label>
                        <textarea rows={3} required placeholder="e.g., Ineligible expense category, missing invoice receipt, or duplicate submission..." value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)}
                            className="w-full text-xs sm:text-sm p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-500 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                        />
                    </div>
                    <div className="flex justify-end gap-2.5 pt-2">
                        <Button type="button" variant="secondary" disabled={actionLoading}
                            onClick={() => {
                                setRejectModalOpen(false);
                                setSelectedExpense(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" variant="danger" disabled={actionLoading || !rejectionReason.trim()}>
                            {actionLoading ? "Rejecting..." : "Confirm Rejection"}
                        </Button>
                    </div>
                </form>
            </Modal>
            <Modal isOpen={!!receiptPreviewUrl} onClose={() => setReceiptPreviewUrl(null)} title="Expense Receipt Preview" >
                <div className="p-2 flex flex-col items-center">
                    <img src={receiptPreviewUrl} alt="Receipt preview" className="max-h-[70vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl" />
                    <div className="mt-4 flex justify-end w-full">
                        <Button variant="secondary" onClick={() => setReceiptPreviewUrl(null)}>Close</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ExpenseList;