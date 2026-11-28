import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { TrendingUp, TrendingDown, DollarSign, PieChart, Calendar, Users, Download, ArrowLeft, RefreshCw, FileText, CheckCircle2, AlertCircle, Clock, Layers} from "lucide-react";
import { expenseService } from "../../services/expenseService";
import { Button, Alert, Loader } from "../../components/ui";

export const ExpenseSummary = () => {
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [downloading, setDownloading] = useState(false);

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
        .toISOString()
        .split("T")[0];
    const lastDay = today.toISOString().split("T")[0];

    const [from, setFrom] = useState(firstDay);
    const [to, setTo] = useState(lastDay);

    const fetchSummary = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await expenseService.getExpenseSummary({ from, to });
            setSummary(res?.data || res);
        } catch (err) {
            setError(
                err.response?.data?.message || "Failed to load financial summary.",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
    }, [from, to]);

    const handleDownloadCsv = async () => {
        try {
            setDownloading(true);
            const blob = await expenseService.getExpenseSummary({
                from,
                to,
                format: "csv",
            });
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute(
                "download",
                `financial-expense-summary-${from}-to-${to}.csv`,
            );
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError("Failed to export CSV.");
        } finally {
            setDownloading(false);
        }
    };

    const setQuickRange = (days) => {
        const end = new Date();
        const start = new Date();
        if (days === "month") {
            start.setDate(1);
        } else {
            start.setDate(start.getDate() - days);
        }
        setFrom(start.toISOString().split("T")[0]);
        setTo(end.toISOString().split("T")[0]);
    };

    const fin = summary?.financialComparison || {};
    const totalIncome = fin.totalIncome || 0;
    const approvedExpenses = fin.approvedExpenses || 0;
    const netProfit = totalIncome - approvedExpenses;
    const profitMargin = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0.0";

    const totalCategoryApproved = (summary?.categories || []).reduce(
        (acc, c) => acc + (c.approvedAmount || 0),
        0,
    );

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                    <Link to="/expenses" title="Back to Expenses"
                        className="p-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 transition-colors shadow-sm"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center shadow-lg shadow-violet-500/5">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-heading">
                                Expense & Income Summary
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                                High-level financial performance, technician claim totals, and category breakdown
                            </p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <button type="button" onClick={fetchSummary} disabled={loading}
                        className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 text-xs font-medium flex items-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-violet-700" : ""}`} />
                        Refresh
                    </button>
                    <button type="button" onClick={handleDownloadCsv} disabled={downloading || loading}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-violet-600/20 transition-all cursor-pointer disabled:opacity-50"
                    >
                        <Download className="w-3.5 h-3.5" />
                        {downloading ? "Exporting..." : "Export CSV"}
                    </button>
                </div>
            </div>
            {error && (
                <Alert variant="danger" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-3.5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                        <Calendar className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                        <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">Reporting Period:</span>
                    </div>
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
                        className="text-xs px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl outline-none focus:border-violet-500 transition-colors"
                    />
                    <span className="text-slate-500 dark:text-slate-400 text-xs">to</span>
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
                        className="text-xs px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl outline-none focus:border-violet-500 transition-colors"
                    />
                </div>
                <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                    <button type="button" onClick={() => setQuickRange(7)}
                        className="px-3 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium transition-all cursor-pointer"
                    >
                        Last 7d
                    </button>
                    <button type="button" onClick={() => setQuickRange(30)}
                        className="px-3 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium transition-all cursor-pointer"
                    >
                        Last 30d
                    </button>
                    <button type="button" onClick={() => setQuickRange("month")}
                        className="px-3 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium transition-all cursor-pointer"
                    >
                        This Month
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="py-24 flex flex-col justify-center items-center">
                    <Loader size="lg" />
                    <span className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">Calculating financial analytics...</span>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Total Revenue (Paid)
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-sm">
                                    <TrendingUp className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-2 font-mono">
                                ₹
                                {totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                From {fin.paymentCount || 0} customer payments
                            </p>
                        </div>

                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Approved Expenses
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shadow-sm">
                                    <TrendingDown className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-300 mt-2 font-mono">
                                ₹
                                {approvedExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                Pending sign-off: ₹{(summary?.statusTotals?.pending || 0).toFixed(2)}
                            </p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Net Profit / Cash Flow
                                </span>
                                <div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm ${netProfit >= 0
                                        ? "bg-violet-500/10 border border-violet-500/20 text-violet-400" : "bg-amber-500/10 border border-amber-500/20 text-amber-400"
                                    }`}
                                >
                                    <DollarSign className="w-5 h-5" />
                                </div>
                            </div>
                            <p className={`text-2xl font-extrabold mt-2 font-mono ${netProfit >= 0 ? "text-violet-700" : "text-amber-800"}`}>
                                ₹
                                {netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2})}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Revenue minus approved expenses</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Operating Margin
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-sm">
                                    <PieChart className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-mono">
                                {profitMargin}%
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                Invoiced: ₹
                                {(fin.totalInvoiced || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2})}
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                                <PieChart className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                                Approved Expenses by Category
                            </h2>

                            {(summary?.categories || []).length === 0 ? (
                                <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">No categorized expenses recorded in this date range.</p>
                            ) : (
                                <div className="space-y-4">
                                    {summary.categories.map((cat) => {
                                        const pct =
                                            totalCategoryApproved > 0
                                                ? Math.round(
                                                    ((cat.approvedAmount || 0) /
                                                        totalCategoryApproved) *
                                                    100,
                                                )
                                                : 0;
                                        return (
                                            <div key={cat.id || cat.name} className="space-y-1.5">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-medium text-slate-800 dark:text-slate-100">{cat.name}</span>
                                                    <div className="text-right">
                                                        <span className="font-semibold text-slate-900 dark:text-white font-mono">
                                                            ₹{(cat.approvedAmount || 0).toFixed(2)}
                                                        </span>
                                                        <span className="text-slate-500 dark:text-slate-400 ml-1.5 font-mono">({pct}%)</span>
                                                    </div>
                                                </div>
                                                <div className="w-full h-2 bg-slate-100/90 rounded-full overflow-hidden">
                                                    <div className="h-full bg-gradient-to-r from-violet-600 to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}/>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl backdrop-blur-sm">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                                Monthly Claim History
                            </h2>
                            {(summary?.monthly || []).length === 0 ? (
                                <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
                                    No monthly history recorded in this period.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left text-slate-700 dark:text-slate-200">
                                        <thead className="bg-white/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                                            <tr>
                                                <th className="py-2.5 px-3">Month</th>
                                                <th className="py-2.5 px-3 text-right">Items</th>
                                                <th className="py-2.5 px-3 text-right">
                                                    Total Claimed
                                                </th>
                                                <th className="py-2.5 px-3 text-right">Approved</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {summary.monthly.map((m) => (
                                                <tr key={m.month} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                                                        {m.month}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400 font-mono">
                                                        {m.count}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-200 font-mono">
                                                        ₹{(m.totalAmount || 0).toFixed(2)}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 dark:text-emerald-300 font-mono">
                                                        ₹{(m.approvedAmount || 0).toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden backdrop-blur-sm">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Users className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                                Technician Expense Claims Breakdown
                            </h2>
                        </div>
                        {(summary?.technicians || []).length === 0 ? (
                            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                                No technician expenses recorded in this date range.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left text-slate-700 dark:text-slate-200">
                                    <thead className="bg-white/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        <tr>
                                            <th className="py-3 px-4">Technician</th>
                                            <th className="py-3 px-4 text-right">Total Claims</th>
                                            <th className="py-3 px-4 text-right">Claimed Total</th>
                                            <th className="py-3 px-4 text-right">Approved Total</th>
                                            <th className="py-3 px-4 text-right">Pending Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                        {summary.technicians.map((t) => (
                                            <tr key={t.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                                <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{t.name || "Unknown Technician"}</td>
                                                <td className="py-3 px-4 text-right text-slate-500 dark:text-slate-400 font-mono">{t.count}</td>
                                                <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200 font-mono font-medium">₹{(t.totalAmount || 0).toFixed(2)}</td>
                                                <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-300 font-mono">₹{(t.approvedAmount || 0).toFixed(2)}</td>
                                                <td className="py-3 px-4 text-right text-amber-800 dark:text-amber-300 font-mono">₹{(t.pendingAmount || 0).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default ExpenseSummary;