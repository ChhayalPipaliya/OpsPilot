import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileText, Search, CreditCard, Banknote, CheckCircle2, Clock, AlertCircle, ArrowUpRight, TrendingUp, Receipt, Eye, Lock } from "lucide-react";
import { invoiceService } from "../../services/invoiceService";
import { paymentService } from "../../services/paymentService";
import { Button } from "../../components/ui/Button";
import { Loader } from "../../components/ui";
import { PaymentReceiptModal } from "../../components/invoices/PaymentReceiptModal";
import { CollectPaymentDrawer } from "../../components/invoices/CollectPaymentDrawer";

export const InvoiceList = () => {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("");
    const [search, setSearch] = useState("");
    const [metrics, setMetrics] = useState(null);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);
    const [activeReceipt, setActiveReceipt] = useState(null);

    const navigate = useNavigate();
    const fetchInvoices = async () => {
        try {
            setLoading(true);
            const res = await invoiceService.listInvoices({
                status: statusFilter || undefined,
                search: search || undefined,
            });

            const items = Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res?.data?.data)
                    ? res.data.data
                    : [];
            setInvoices(items);
        } catch (err) {
            console.error("Failed to load invoices:", err);
        } finally {
            setLoading(false);
        }
    };

    const fetchMetrics = async () => {
        try {
            const res = await paymentService.getReconciliationSummary();
            if (res?.data?.metrics) {
                setMetrics(res.data.metrics);
            }
        } catch (err) {
            console.error("Failed to load financial metrics:", err);
        }
    };

    useEffect(() => {
        fetchInvoices();
        fetchMetrics();
    }, [statusFilter]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchInvoices();
    };

    const handleFinalize = async (invoiceId) => {
        try {
            await invoiceService.finalizeInvoice(invoiceId);
            await fetchInvoices();
            await fetchMetrics();
        } catch (err) {
            alert(err.message || "Failed to finalize invoice");
        }
    };

    const openPayment = (inv) => {
        setSelectedInvoice(inv);
        setPaymentDrawerOpen(true);
    };

    const handlePaymentSuccess = async (result) => {
        setPaymentDrawerOpen(false);
        await fetchInvoices();
        await fetchMetrics();

        const pId = result?.payment?.id || result?.paymentId;
        if (pId) {
            try {
                const rRes = await paymentService.getReceipt(pId);
                setActiveReceipt(rRes.data);
                setReceiptModalOpen(true);
            } catch (err) {
                console.error("Failed to load receipt:", err);
            }
        }
    };

    const openReceiptForInvoice = async (inv) => {
        try {
            const invDetail = await invoiceService.getInvoiceById(inv.id);
            const payments = invDetail.data?.payments || [];
            const capturedPayment = payments.find((p) => p.status === "CAPTURED");
            if (capturedPayment) {
                const rRes = await paymentService.getReceipt(capturedPayment.id);
                setActiveReceipt(rRes.data);
                setReceiptModalOpen(true);
            } else {
                alert("No captured payment found for this invoice.");
            }
        } catch  {
            alert("Failed to load receipt details.");
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "PAID":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                        <CheckCircle2 className="w-3 h-3" />PAID
                    </span>
                );
            case "PENDING_PAYMENT":
            case "FINALIZED":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                        <Clock className="w-3 h-3" />DUE
                    </span>
                );
            case "DRAFT":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">DRAFT</span>
                );
            case "VOID":
                return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">VOID</span>
                );
            default:
                return <span className="text-xs text-slate-500 dark:text-slate-400">{status}</span>;
        }
    };

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight font-heading">Invoicing & Payment Operations</h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Manage client billing, Razorpay online gateway, on-site cash collections, and receipts.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="outline" onClick={() => navigate("/reconciliation")} className="text-xs flex items-center gap-1.5 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                        <span>Reconciliation</span>
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Invoiced</span>
                        <FileText className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-2 font-heading">₹{metrics ? metrics.totalInvoiced.toLocaleString("en-IN") : "0.00"}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">{metrics?.totalInvoicesCount || 0} Invoices Issued</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Razorpay Online</span>
                        <CreditCard className="w-4 h-4 text-indigo-700 dark:text-indigo-300" />
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-2 font-heading text-indigo-700">₹
                        {metrics ? metrics.onlineCollected.toLocaleString("en-IN") : "0.00"}
                    </div>
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-300 mt-1 flex items-center gap-1"><CheckCircle2 className="w-2.5 h-2.5" /> Instant Gateway Capture</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cash Collected</span>
                        <Banknote className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-2 font-heading text-emerald-700">
                        ₹{metrics ? metrics.cashCollected.toLocaleString("en-IN") : "0.00"}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Field On-Site Receipts</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Balance Due</span>
                        <AlertCircle className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-2 font-heading text-amber-800">₹
                        {metrics
                            ? metrics.totalOutstanding.toLocaleString("en-IN")
                            : "0.00"}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">{metrics?.pendingInvoicesCount || 0} Pending Settlements</div>
                </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                    {[
                        { label: "All", value: "" },
                        { label: "Drafts", value: "DRAFT" },
                        { label: "Pending", value: "PENDING_PAYMENT" },
                        { label: "Paid", value: "PAID" },
                        { label: "Void", value: "VOID" },
                    ].map((tab) => (
                        <button key={tab.value} onClick={() => setStatusFilter(tab.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${statusFilter === tab.value
                                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <form onSubmit={handleSearchSubmit} className="relative sm:w-72">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                    <input type="text" placeholder="Search invoice, customer..." value={search} onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                </form>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden shadow-xl">
                {loading ? (
                    <div className="p-12 flex items-center justify-center"><Loader size="md" /></div>
                ) : invoices.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                        <FileText className="w-10 h-10 text-slate-600 dark:text-slate-300 mx-auto" />
                        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">No invoices found</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">Invoices are automatically created when field jobs are completed or can be created manually.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold">
                                <tr>
                                    <th className="py-3 px-4">Invoice #</th>
                                    <th className="py-3 px-4">Customer</th>
                                    <th className="py-3 px-4">Job Reference</th>
                                    <th className="py-3 px-4 text-center">Status</th>
                                    <th className="py-3 px-4 text-right">Total Amount</th>
                                    <th className="py-3 px-4 text-right">Balance Due</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                                            <Link to={`/invoices/${inv.id}`} className="hover:text-blue-700 transition-colors flex items-center gap-1.5">
                                                {inv.invoice_number}
                                                <ArrowUpRight className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                            </Link>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="font-semibold text-slate-800 dark:text-slate-100">{inv.customer_name}</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{inv.customer_phone}</div>
                                        </td>
                                        <td className="py-3 px-4">
                                            {inv.job_number ? (
                                                <Link to={`/jobs/${inv.job_id}`} className="font-mono text-blue-700 dark:text-blue-300 hover:underline">#{inv.job_number}</Link>
                                            ) : (
                                                <span className="text-slate-500 dark:text-slate-400">—</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-center">{getStatusBadge(inv.status)}</td>
                                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800 dark:text-slate-100">₹{parseFloat(inv.total_amount).toFixed(2)}</td>
                                        <td className="py-3 px-4 text-right font-mono font-bold">
                                            {parseFloat(inv.balance_due) > 0 ? (
                                                <span className="text-amber-800 dark:text-amber-300">₹{parseFloat(inv.balance_due).toFixed(2)}</span>
                                            ) : (
                                                <span className="text-emerald-700 dark:text-emerald-300">₹0.00</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {inv.status === "DRAFT" && (
                                                    <Button size="sm" variant="outline" onClick={() => handleFinalize(inv.id)} className="text-[11px] h-7 px-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1">
                                                        <Lock className="w-3 h-3 text-amber-800 dark:text-amber-300" />
                                                        <span>Finalize</span>
                                                    </Button>
                                                )}

                                                {parseFloat(inv.balance_due) > 0 &&
                                                    inv.status !== "DRAFT" &&
                                                    inv.status !== "VOID" && (
                                                        <Button size="sm" onClick={() => openPayment(inv)}
                                                            className="text-[11px] h-7 px-2.5 bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1 font-semibold shadow-sm"
                                                        >
                                                            <CreditCard className="w-3 h-3" />
                                                            <span>Collect</span>
                                                        </Button>
                                                    )}

                                                {inv.status === "PAID" && (
                                                    <Button size="sm" variant="outline" onClick={() => openReceiptForInvoice(inv)}
                                                        className="text-[11px] h-7 px-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 flex items-center gap-1"
                                                    >
                                                        <Receipt className="w-3 h-3" />
                                                        <span>Receipt</span>
                                                    </Button>
                                                )}
                                                <Button size="sm" variant="ghost" onClick={() => navigate(`/invoices/${inv.id}`)} className="h-7 w-7 p-0 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                                                    <Eye className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <CollectPaymentDrawer invoice={selectedInvoice} isOpen={paymentDrawerOpen} onClose={() => setPaymentDrawerOpen(false)} onPaymentSuccess={handlePaymentSuccess}/>
            <PaymentReceiptModal receipt={activeReceipt} isOpen={receiptModalOpen} onClose={() => setReceiptModalOpen(false)}/>
        </div>
    );
};

export default InvoiceList;