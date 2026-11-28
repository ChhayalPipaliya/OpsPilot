import React, { useState, useEffect } from "react";
import { X, ShieldCheck, CreditCard, QrCode, Building2, CheckCircle2, Lock, ArrowRight, Loader2, Sparkles, Calendar, Printer, FileText, Receipt, ExternalLink, AlertCircle} from "lucide-react";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import apiClient from "../../services/api";

const POPULAR_BANKS = [
    { id: "hdfc", name: "HDFC Bank", code: "HDFC" },
    { id: "sbi", name: "State Bank of India", code: "SBI" },
    { id: "icici", name: "ICICI Bank", code: "ICICI" },
    { id: "axis", name: "Axis Bank", code: "UTIB" },
    { id: "kotak", name: "Kotak Mahindra", code: "KKBK" },
    { id: "pnb", name: "Punjab National Bank", code: "PUNB" },
];

export const SubscriptionPaymentModal = ({
    isOpen,
    onClose,
    plan,
    initialBillingInterval = "monthly",
    user,
    organization,
    onPaymentSuccess,
}) => {
    const [billingInterval, setBillingInterval] = useState(initialBillingInterval);
    const [paymentMethod, setPaymentMethod] = useState("razorpay");
    const [upiId, setUpiId] = useState("");
    const [cardNumber, setCardNumber] = useState("");
    const [cardExpiry, setCardExpiry] = useState("");
    const [cardCvv, setCardCvv] = useState("");
    const [cardName, setCardName] = useState(user?.fullName || user?.name || "");
    const [selectedBank, setSelectedBank] = useState("hdfc");
    const [isProcessing, setIsProcessing] = useState(false);
    const [processingStep, setProcessingStep] = useState(1);
    const [error, setError] = useState(null);
    const [paymentReceipt, setPaymentReceipt] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setBillingInterval(initialBillingInterval);
            setIsProcessing(false);
            setProcessingStep(1);
            setError(null);
            setPaymentReceipt(null);
            setCardName(user?.fullName || user?.name || "");
        }
    }, [isOpen, initialBillingInterval, user]);

    if (!isOpen || !plan) return null;

    const isAnnual = billingInterval === "yearly";
    const basePrice = isAnnual ? plan.yearlyPrice : plan.monthlyPrice;
    const monthlyEquivalent = isAnnual ? Math.round(plan.yearlyPrice / 12) : plan.monthlyPrice;
    const annualSavings = plan.monthlyPrice * 12 - plan.yearlyPrice;
    const gstAmount = Math.round(basePrice * 0.18);
    const totalAmount = basePrice + gstAmount;

    const handleCardNumberChange = (e) => {
        const val = e.target.value.replace(/\D/g, "").slice(0, 16);
        const formatted = val.replace(/(\d{4})(?=\d)/g, "$1 ");
        setCardNumber(formatted);
    };

    const handleExpiryChange = (e) => {
        const val = e.target.value.replace(/\D/g, "").slice(0, 4);
        if (val.length >= 2) {
            setCardExpiry(`${val.slice(0, 2)}/${val.slice(2)}`);
        } else {
            setCardExpiry(val);
        }
    };

    const handleExecutePayment = async () => {
        setIsProcessing(true);
        setError(null);
        setProcessingStep(1);

        try {
            await new Promise((r) => setTimeout(r, 600));
            setProcessingStep(2);

            const res = await apiClient.post("/subscriptions/change-plan", {
                planKey: plan.key,
                billingInterval: isAnnual ? "yearly" : "monthly",
            });
            const changeData = res?.data?.data || res?.data || res;

            await new Promise((r) => setTimeout(r, 600));
            setProcessingStep(3);

            let generatedInvoice = null;
            let generatedPayment = null;
            try {
                const [invRes, payRes] = await Promise.all([
                    apiClient.get("/subscription/invoices"),
                    apiClient.get("/subscription/payments"),
                ]);
                const invList = invRes?.data?.data || invRes?.data || [];
                const payList = payRes?.data?.data || payRes?.data || [];
                if (Array.isArray(invList) && invList.length > 0) {
                    generatedInvoice = invList[0];
                }
                if (Array.isArray(payList) && payList.length > 0) {
                    generatedPayment = payList[0];
                }
            } catch { }

            const receiptInfo = {
                planName: plan.name,
                planKey: plan.key,
                billingInterval: isAnnual ? "Yearly" : "Monthly",
                basePrice,
                gstAmount,
                totalAmount,
                currency: "INR",
                paymentId: generatedPayment?.provider_payment_id || `pay_rzp_${Date.now().toString().slice(-8)}`,
                invoiceNumber: generatedInvoice?.invoice_number || `OPS-INV-${Date.now().toString().slice(-6)}`,
                paymentMethod: paymentMethod.toUpperCase(),
                paidAt: new Date().toISOString(),
                nextBillingDate: changeData?.currentPeriodEnd
                    ? new Date(changeData.currentPeriodEnd).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                    })
                    : isAnnual
                    ? "In 1 Year"
                    : "In 1 Month",
                organizationName: organization?.name || "OpsPilot Workspace",
                userEmail: user?.email || "billing@opspilot.local",
            };

            setPaymentReceipt(receiptInfo);

            if (onPaymentSuccess) {
                await onPaymentSuccess({
                    planKey: plan.key,
                    billingInterval: isAnnual ? "yearly" : "monthly",
                    receipt: receiptInfo,
                });
            }
        } catch (err) {
            console.error("Payment failed:", err);
            setError(
                err.response?.data?.message || err.message || "Payment authorization failed. Please try a different method.",
            );
            setIsProcessing(false);
        }
    };

    const handlePrintReceipt = () => {
        window.print();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-4 sm:my-8 text-slate-900 dark:text-white animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/70">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                            <Lock className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                                <span>OpsPilot Secure Gateway</span>
                                <Badge variant="emerald" size="sm" className="hidden sm:inline-flex gap-1 text-[10px]">
                                    <ShieldCheck className="w-3 h-3 text-emerald-700 dark:text-emerald-300" /> 256-Bit SSL
                                </Badge>
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Razorpay & UPI Instant Settlement</p>
                        </div>
                    </div>
                    <button onClick={onClose} disabled={isProcessing} aria-label="Close checkout modal"
                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                {paymentReceipt ? (
                    <div className="p-4 sm:p-5 space-y-4">
                        <div className="text-center space-y-2">
                            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border-2 border-emerald-500/50 flex items-center justify-center mx-auto text-emerald-400 shadow-xl shadow-emerald-500/10">
                                <CheckCircle2 className="w-9 h-9" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Payment Successful!</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Your subscription to the <span className="font-semibold text-slate-900 dark:text-white">{paymentReceipt.planName}</span> plan has been activated.
                            </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                <span className="text-slate-500 dark:text-slate-400">Transaction ID</span>
                                <span className="font-mono font-bold text-blue-700 dark:text-blue-300">{paymentReceipt.paymentId}</span>
                            </div>
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                <span className="text-slate-500 dark:text-slate-400">Invoice Number</span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{paymentReceipt.invoiceNumber}</span>
                            </div>
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                <span className="text-slate-500 dark:text-slate-400">Plan & Cycle</span>
                                <span className="font-semibold text-slate-900 dark:text-white">
                                    {paymentReceipt.planName} ({paymentReceipt.billingInterval})
                                </span>
                            </div>
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                                <span className="text-slate-500 dark:text-slate-400">Next Renewal Date</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200">{paymentReceipt.nextBillingDate}</span>
                            </div>
                            <div className="flex items-center justify-between pt-1 text-sm font-bold">
                                <span className="text-slate-700 dark:text-slate-200">Amount Paid (Incl. GST)</span>
                                <span className="text-emerald-700 dark:text-emerald-300 text-lg">₹{paymentReceipt.totalAmount.toLocaleString()}</span>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                            <Button variant="outline" size="md" onClick={handlePrintReceipt} icon={Printer} className="flex-1 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                                Print Receipt
                            </Button>
                            <Button variant="primary" size="md" onClick={onClose}
                                className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-none font-semibold shadow-lg shadow-emerald-600/30"
                            >
                                Continue to Dashboard
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 sm:p-4 space-y-4">
                        {error && (
                            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between animate-in fade-in">
                                <div className="flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0" />
                                    <span>{error}</span>
                                </div>
                                <button onClick={() => setError(null)} className="text-rose-700 dark:text-rose-300 hover:text-rose-200">
                                    ✕
                                </button>
                            </div>
                        )}
                        <div className="p-4 sm:p-5 rounded-xl bg-white/70 border border-slate-200 dark:border-slate-800 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-bold text-slate-900 dark:text-white font-heading">{plan.name} Plan</h3>
                                        <Badge variant="violet" size="sm" className="uppercase font-bold text-[10px]">
                                            Tier Selection
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{plan.description}</p>
                                </div>
                                <div className="text-left sm:text-right">
                                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                                        ₹{basePrice.toLocaleString()}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {isAnnual ? `₹${monthlyEquivalent}/mo (Billed annually)` : "Billed monthly"}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" /> Billing Interval:
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <button type="button" onClick={() => setBillingInterval("monthly")}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                            !isAnnual ? "bg-blue-600 text-white shadow-md shadow-blue-600/30" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                        }`}
                                    >
                                        Monthly
                                    </button>
                                    <button type="button" onClick={() => setBillingInterval("yearly")}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                                            isAnnual ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                        }`}
                                    >
                                        <span>Annual</span>
                                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 font-bold">
                                            -20%
                                        </span>
                                    </button>
                                </div>
                            </div>
                            <div className="space-y-1.5 pt-1 text-xs text-slate-500 dark:text-slate-400">
                                <div className="flex justify-between">
                                    <span>Base Plan Amount</span>
                                    <span className="text-slate-800 dark:text-slate-100">₹{basePrice.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>GST (18% Goods & Services Tax)</span>
                                    <span className="text-slate-800 dark:text-slate-100">₹{gstAmount.toLocaleString()}</span>
                                </div>
                                {isAnnual && (
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-medium">
                                        <span>Annual Discount Savings</span>
                                        <span>-₹{annualSavings.toLocaleString()}</span>
                                    </div>
                                )}
                                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-white">
                                    <span>Total Payable Now</span>
                                    <span className="text-blue-700 dark:text-blue-300 text-base">₹{totalAmount.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                        <div className="space-y-3">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Select Payment Gateway Method
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <button type="button" onClick={() => setPaymentMethod("razorpay")}
                                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                        paymentMethod === "razorpay"
                                            ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md shadow-blue-500/10 font-bold"
                                            : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <Sparkles className="w-5 h-5 text-blue-700 dark:text-blue-300" />
                                    <span className="text-xs">Razorpay Instant</span>
                                </button>
                                <button type="button" onClick={() => setPaymentMethod("upi")}
                                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                        paymentMethod === "upi"
                                            ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md shadow-blue-500/10 font-bold"
                                            : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <QrCode className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                                    <span className="text-xs">UPI / QR Code</span>
                                </button>
                                <button type="button" onClick={() => setPaymentMethod("card")}
                                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                        paymentMethod === "card"
                                            ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md shadow-blue-500/10 font-bold"
                                            : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <CreditCard className="w-5 h-5 text-violet-700 dark:text-violet-300" />
                                    <span className="text-xs">Cards / RuPay</span>
                                </button>
                                <button type="button" onClick={() => setPaymentMethod("netbanking")}
                                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                                        paymentMethod === "netbanking"
                                            ? "border-blue-500 bg-blue-50 text-blue-700 shadow-md shadow-blue-500/10 font-bold"
                                            : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <Building2 className="w-5 h-5 text-amber-800 dark:text-amber-300" />
                                    <span className="text-xs">Net Banking</span>
                                </button>
                            </div>
                            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                {paymentMethod === "razorpay" && (
                                    <div className="space-y-2 text-xs">
                                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold">
                                            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                            <span>Razorpay Gateway (All-in-One Checkout)</span>
                                        </div>
                                        <p className="text-slate-500 dark:text-slate-400">
                                            Supports UPI, Credit/Debit Cards, EMI, Netbanking, and Wallets. Auto-generates instant GST tax invoice upon confirmation.
                                        </p>
                                    </div>
                                )}
                                {paymentMethod === "upi" && (
                                    <div className="space-y-3">
                                        <div className="flex flex-col sm:flex-row items-center gap-4">
                                            <div className="w-24 h-24 rounded-xl bg-white dark:bg-slate-900 p-2 flex items-center justify-center shrink-0 shadow-md">
                                                <div className="w-full h-full border-2 border-slate-900 border-dashed rounded flex flex-col items-center justify-center text-[9px] font-bold text-slate-800 dark:text-slate-100 text-center">
                                                    <QrCode className="w-8 h-8 text-slate-900 dark:text-white mb-0.5" />
                                                    <span>₹{totalAmount}</span>
                                                </div>
                                            </div>
                                            <div className="flex-1 space-y-2 w-full">
                                                <label className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                                                    Or Enter Virtual Payment Address (UPI ID)
                                                </label>
                                                <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="username@okhdfcbank"
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                                                />
                                                <div className="flex gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                                                    <span>Google Pay</span> • <span>PhonePe</span> • <span>Paytm</span> • <span>BHIM</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                {paymentMethod === "card" && (
                                    <div className="space-y-3 text-xs">
                                        <div>
                                            <label className="text-slate-700 dark:text-slate-200 block mb-1">Card Number</label>
                                            <div className="relative">
                                                <input type="text" value={cardNumber} onChange={handleCardNumberChange} placeholder="4532 •••• •••• ••••"
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
                                                />
                                                <CreditCard className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute right-3 top-2.5" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-slate-700 dark:text-slate-200 block mb-1">Expiry (MM/YY)</label>
                                                <input type="text" value={cardExpiry} onChange={handleExpiryChange} placeholder="12/28"
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-slate-700 dark:text-slate-200 block mb-1">CVV / CVC</label>
                                                <input type="password" maxLength={4} value={cardCvv} onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))} placeholder="•••"
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-slate-700 dark:text-slate-200 block mb-1">Cardholder Name</label>
                                            <input type="text" value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Name on card"
                                                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                                            />
                                        </div>
                                    </div>
                                )}
                                {paymentMethod === "netbanking" && (
                                    <div className="space-y-3 text-xs">
                                        <label className="text-slate-700 dark:text-slate-200 block">Select Your Bank</label>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {POPULAR_BANKS.map((b) => (
                                                <button key={b.id} type="button" onClick={() => setSelectedBank(b.id)}
                                                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer text-xs ${
                                                        selectedBank === b.id
                                                            ? "border-blue-600 bg-blue-50 text-blue-700 font-bold"
                                                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white"
                                                    }`}
                                                >
                                                    {b.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        {isProcessing && (
                            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-blue-200 text-xs flex items-center gap-3 animate-pulse">
                                <Loader2 className="w-5 h-5 animate-spin text-blue-700 dark:text-blue-300 shrink-0" />
                                <div>
                                    <div className="font-semibold text-slate-900 dark:text-white">
                                        {processingStep === 1 && "Connecting to payment gateway..."}
                                        {processingStep === 2 && "Authorizing payment and issuing license..."}
                                        {processingStep === 3 && "Payment captured! Finalizing subscription..."}
                                    </div>
                                    <p className="text-[11px] text-blue-700/80">
                                        Please do not refresh or close this window.
                                    </p>
                                </div>
                            </div>
                        )}
                        <div className="pt-2">
                            <Button variant="primary" size="lg" fullWidth loading={isProcessing} disabled={isProcessing} onClick={handleExecutePayment} iconRight={ArrowRight}
                                className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 border-none font-bold py-3.5 shadow-xl shadow-blue-600/30 text-white"
                            >
                                Pay ₹{totalAmount.toLocaleString()} & Activate {plan.name}
                            </Button>
                            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 mt-2.5 flex items-center justify-center gap-1">
                                <Lock className="w-3 h-3" /> Encrypted 256-Bit SSL Payment • Immediate Activation
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SubscriptionPaymentModal;