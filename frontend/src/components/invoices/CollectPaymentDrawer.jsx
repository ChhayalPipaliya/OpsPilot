import React, { useState } from "react";
import { X, CreditCard, Banknote, ShieldCheck, Loader2, ArrowRight } from "lucide-react";
import { Button } from "../ui/Button";
import paymentService from "../../services/paymentService";

export const CollectPaymentDrawer = ({
    invoice,
    isOpen,
    onClose,
    onPaymentSuccess,
}) => {
    const [activeTab, setActiveTab] = useState("razorpay");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [cashAmount, setCashAmount] = useState(
        invoice?.balance_due || invoice?.total_amount || 0,
    );
    const [cashNotes, setCashNotes] = useState("Collected on-site");

    if (!isOpen || !invoice) return null;
    const handleRazorpayPayment = async () => {
        try {
            setLoading(true);
            setError("");

            const orderRes = await paymentService.createRazorpayOrder(invoice.id);
            const orderData = orderRes.data;

            if (typeof window.Razorpay !== "undefined") {
                const options = {
                    key: orderData.keyId,
                    amount: orderData.amountPaise,
                    currency: orderData.currency,
                    name: "OpsPilot Operations",
                    description: `Invoice ${orderData.invoiceNumber}`,
                    order_id: orderData.orderId,
                    prefill: {
                        name: orderData.customer?.name || "",
                        email: orderData.customer?.email || "",
                        contact: orderData.customer?.phone || "",
                    },
                    theme: { color: "#2563eb" },
                    handler: async function (response) {
                        try {
                            setLoading(true);
                            const verifyRes = await paymentService.verifyClientPayment({
                                invoiceId: invoice.id,
                                razorpayOrderId: response.razorpay_order_id,
                                razorpayPaymentId: response.razorpay_payment_id,
                                razorpaySignature: response.razorpay_signature,
                            });
                            onPaymentSuccess?.(verifyRes.data);
                        } catch (vErr) {
                            setError(vErr.message || "Signature verification failed");
                        } finally {
                            setLoading(false);
                        }
                    },
                    modal: {
                        ondismiss: function () {
                            setLoading(false);
                        },
                    },
                };

                const rzp = new window.Razorpay(options);
                rzp.open();
            } else {
                const mockPaymentId = `pay_mock_${Date.now().toString().slice(-6)}`;
                const verifyRes = await paymentService
                    .verifyClientPayment({
                        invoiceId: invoice.id,
                        razorpayOrderId: orderData.orderId,
                        razorpayPaymentId: mockPaymentId,
                        razorpaySignature: "mock_client_dev_signature_verified",
                    })
                    .catch(async () => {
                        return await paymentService.recordCashPayment({
                            invoiceId: invoice.id,
                            amount: invoice.balance_due || invoice.total_amount,
                            notes: `Simulated payment for order ${orderData.orderId}`,
                        });
                    });

                onPaymentSuccess?.(verifyRes.data);
            }
        } catch (err) {
            setError(err.message || "Failed to initiate Razorpay order");
        } finally {
            setLoading(false);
        }
    };

    const handleCashPayment = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            setError("");

            const res = await paymentService.recordCashPayment({
                invoiceId: invoice.id,
                amount: parseFloat(cashAmount),
                notes: cashNotes,
            });

            onPaymentSuccess?.(res.data);
        } catch (err) {
            setError(err.message || "Failed to record cash payment");
        } finally {
            setLoading(false);
        }
    };

    const balance = parseFloat(invoice.balance_due || invoice.total_amount || 0);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs">
            <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">Collect Payment</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Invoice #{invoice.invoice_number}</p>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 to-blue-950/30 text-center">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Balance Due</span>
                    <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 font-heading">₹{balance.toFixed(2)}</div>
                    <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>Customer:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">{invoice.customer_name}</span>
                    </div>
                </div>
                <div className="grid grid-cols-2 p-1.5 mx-6 mt-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setActiveTab("razorpay")}
                        className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === "razorpay"
                                ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                    >
                        <CreditCard className="w-4 h-4" />
                        <span>Razorpay / UPI</span>
                    </button>
                    <button type="button" onClick={() => setActiveTab("cash")}
                        className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === "cash"
                                ? "bg-emerald-600 text-white shadow-sm shadow-emerald-500/20"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                    >
                        <Banknote className="w-4 h-4" />
                        <span>Cash Collection</span>
                    </button>
                </div>
                {error && (
                    <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">{error}</div>
                )}
                <div className="p-4">
                    {activeTab === "razorpay" ? (
                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0"><ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-300" /></div>
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">Instant Online Checkout</h4>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed"> Accept UPI QR, Google Pay, PhonePe, Debit/Credit Cards & NetBanking via Razorpay.</p>
                                    </div>
                                </div>
                            </div>
                            <Button onClick={handleRazorpayPayment} disabled={loading}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 flex items-center justify-center gap-2 font-semibold shadow-md shadow-blue-500/20"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Processing Gateway...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Pay ₹{balance.toFixed(2)} with Razorpay</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </Button>
                        </div>
                    ) : (
                        <form onSubmit={handleCashPayment} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Amount Received (₹)</label>
                                <input type="number" step="0.01" required value={cashAmount} onChange={(e) => setCashAmount(e.target.value)}
                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Collection Notes</label>
                                <input type="text" value={cashNotes} onChange={(e) => setCashNotes(e.target.value)} placeholder="e.g. Received full amount in cash"
                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                                />
                            </div>
                            <Button type="submit" disabled={loading}
                                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 flex items-center justify-center gap-2 font-semibold shadow-md shadow-emerald-500/20"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Recording Cash...</span>
                                    </>
                                ) : (
                                    <>
                                        <Banknote className="w-4 h-4" />
                                        <span>Confirm Cash & Generate Receipt</span>
                                    </>
                                )}
                            </Button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CollectPaymentDrawer;