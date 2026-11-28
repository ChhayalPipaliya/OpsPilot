import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CreditCard, ShieldCheck, Receipt } from "lucide-react";
import { paymentService } from "../../services/paymentService";
import { Button } from "../../components/ui/Button";
import { Loader } from "../../components/ui";
import { PaymentReceiptModal } from "../../components/invoices/PaymentReceiptModal";

export const ReconciliationView = () => {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeReceipt, setActiveReceipt] = useState(null);
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);

    const fetchReconciliation = async () => {
        try {
            setLoading(true);
            const res = await paymentService.getReconciliationSummary();
            setData(res.data);
        } catch (err) {
            console.error("Failed to load reconciliation:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReconciliation();
    }, []);

    const handleViewReceipt = async (paymentId) => {
        try {
            const res = await paymentService.getReceipt(paymentId);
            setActiveReceipt(res.data);
            setReceiptModalOpen(true);
        } catch  {
            alert("Failed to load receipt");
        }
    };

    if (loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center"><Loader size="lg" /></div>
        );
    }

    const metrics = data?.metrics || {};
    const ledger = data?.settlementLedger || {};
    const recentPayments = data?.recentSettledPayments || [];

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <button onClick={() => navigate("/invoices")} className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-2">
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to Invoices</span>
                    </button>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight font-heading">Financial Reconciliation & Settlement Ledger</h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1"> Real-time audit tracking comparing online gateway collections vs on-site field cash.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Ledger Status: {ledger.reconciliationStatus || "BALANCED"}</span>
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Billed Invoices</span>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-heading">
                        ₹{metrics.totalInvoiced?.toLocaleString("en-IN") || "0.00"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {metrics.totalInvoicesCount || 0} Invoices generated
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Collected</span>
                    <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-2 font-heading">
                        ₹{metrics.totalCollected?.toLocaleString("en-IN") || "0.00"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{metrics.totalTransactions || 0} Settled transactions</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Razorpay Online</span>
                    <div className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 mt-2 font-heading">
                        ₹{metrics.onlineCollected?.toLocaleString("en-IN") || "0.00"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Est. Fees: ₹{metrics.estimatedGatewayFees?.toFixed(2) || "0.00"}
                    </div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cash on Site</span>
                    <div className="text-2xl font-extrabold text-sky-700 mt-2 font-heading">
                        ₹{metrics.cashCollected?.toLocaleString("en-IN") || "0.00"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Direct Field Collection</div>
                </div>
            </div>
            <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-white to-indigo-50/70 dark:from-blue-950/40 dark:via-slate-900 dark:to-indigo-950/40 border border-blue-900/40 space-y-4 shadow-lg">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            <span>Razorpay Payout & Net Bank Settlement Ledger</span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Net payout deposited into linked business bank account after gateway processing fee deduction.</p>
                    </div>
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70">Auto-Settlement T+1</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                        <span className="text-slate-500 dark:text-slate-400">Gross Razorpay Volume:</span>
                        <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono mt-0.5">₹{metrics.onlineCollected?.toFixed(2) || "0.00"}</div>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400">Estimated Gateway Fee (2% + GST):</span>
                        <div className="text-base font-extrabold text-rose-700 dark:text-rose-300 font-mono mt-0.5">-₹{metrics.estimatedGatewayFees?.toFixed(2) || "0.00"}</div>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400">Net Estimated Bank Settlement:</span>
                        <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                            ₹{metrics.netSettledOnline?.toFixed(2) || "0.00"}
                        </div>
                    </div>
                </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden shadow-xl">
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 font-heading">
                        <Receipt className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <span>Settled Payment Ledger</span>
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{recentPayments.length} Recent entries</span>
                </div>
                {recentPayments.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">No settled transactions recorded yet.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold">
                                <tr>
                                    <th className="py-3 px-4">Receipt #</th>
                                    <th className="py-3 px-4">Invoice #</th>
                                    <th className="py-3 px-4">Customer</th>
                                    <th className="py-3 px-4">Method</th>
                                    <th className="py-3 px-4">Transaction ID</th>
                                    <th className="py-3 px-4 text-right">Amount</th>
                                    <th className="py-3 px-4 text-center">Settled Date</th>
                                    <th className="py-3 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {recentPayments.map((p) => (
                                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                                        <td className="py-3 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-300">{p.receipt_number}</td>
                                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-200">{p.invoice_number}</td>
                                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{p.customer_name}</td>
                                        <td className="py-3 px-4">
                                            <span
                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.payment_method === "RAZORPAY"
                                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                }`}
                                            >
                                                {p.payment_method}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 truncate [140px]">{p.gateway_payment_id}</td>
                                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">₹{parseFloat(p.amount).toFixed(2)}</td>
                                        <td className="py-3 px-4 text-center text-slate-500 dark:text-slate-400">
                                            {new Date(p.captured_at).toLocaleDateString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <Button size="sm" variant="outline" onClick={() => handleViewReceipt(p.id)} className="text-[11px] h-6 px-2 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200">
                                                Receipt
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <PaymentReceiptModal receipt={activeReceipt} isOpen={receiptModalOpen} onClose={() => setReceiptModalOpen(false)}/>
        </div>
    );
};

export default ReconciliationView;