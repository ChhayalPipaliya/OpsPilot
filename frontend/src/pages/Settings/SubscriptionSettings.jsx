import React, { useState, useEffect } from "react";
import { CreditCard, Check, ArrowRight, RefreshCw, Layers, ShieldCheck, Calendar, Receipt, Download, Printer, Sparkles, CheckCircle2, Lock, ExternalLink, Clock, FileText} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useEntitlements } from "../../hooks/useEntitlements";
import apiClient from "../../services/api";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { SubscriptionPaymentModal } from "../../components/subscription/SubscriptionPaymentModal";
import { PaymentReceiptModal } from "../../components/invoices/PaymentReceiptModal";

const TIERS = [
    {
        key: "starter",
        name: "Starter",
        monthlyPrice: 499,
        yearlyPrice: 4990,
        description: "Essential field dispatching and basic tracking for small service shops.",
        color: "blue",
        badge: null,
        limits: {
            technicians: "3 Field Techs",
            jobs: "100 Jobs / month",
            customers: "500 Customers",
            storage: "1 GB Cloud Storage",
        },
        features: [
            "Job Scheduling & Dispatching",
            "Customer & Asset Profiles",
            "Photo Service Proof (Check-in/out)",
            "GST Invoicing & Billing",
            "Standard Email Support",
        ],
        locked: [
            "Live GPS Technician Tracking",
            "Customer OTP Completion Sign-Off",
            "Automated WhatsApp & SMS Reminders",
            "Dynamic Technical Fields",
            "Automation Rules Engine",
            "Multi-Branch & Territory Management",
        ],
    },
    {
        key: "growth",
        name: "Growth",
        monthlyPrice: 999,
        yearlyPrice: 9990,
        description: "Complete automation, live GPS tracking & proofs for scaling teams.",
        color: "violet",
        badge: "Most Popular",
        limits: {
            technicians: "10 Field Techs",
            jobs: "500 Jobs / month",
            customers: "5,000 Customers",
            storage: "10 GB Cloud Storage",
        },
        features: [
            "Everything in Starter, plus:",
            "Live GPS Technician Tracking & Routes",
            "Customer OTP Completion Sign-Off",
            "Dynamic Technical Specifications Fields",
            "Automated AMC & Service Reminders",
            "WhatsApp & SMS Delivery Alerts",
            "Priority WhatsApp & Phone Support",
        ],
        locked: [
            "Automation Rules Engine",
            "Multi-Branch & Territory Management",
            "API Access & Webhook Integrations",
        ],
    },
    {
        key: "business",
        name: "Business",
        monthlyPrice: 1999,
        yearlyPrice: 19990,
        description: "High-volume multi-branch operations with full rules engine & dedicated SLA.",
        color: "amber",
        badge: "Full Power",
        limits: {
            technicians: "50 Field Techs",
            jobs: "2,500 Jobs / month",
            customers: "25,000 Customers",
            storage: "50 GB Cloud Storage",
        },
        features: [
            "Everything in Growth, plus:",
            "Full Automation Rules Engine",
            "Multi-Branch & Territory Routing",
            "Unlimited AMCs & Preventive Maintenance",
            "Custom Staff Roles & Audit Logs",
            "API Access & Custom Webhooks",
            "24/7 Dedicated Account Manager",
        ],
        locked: [],
    },
];

export const SubscriptionSettings = () => {
    const { user, organization, refreshOrganization } = useAuth();
    const { planKey, planName, status, refreshEntitlements } = useEntitlements();

    const [usageData, setUsageData] = useState(null);
    const [loadingUsage, setLoadingUsage] = useState(true);
    const [isAnnual, setIsAnnual] = useState(false);
    const [invoices, setInvoices] = useState([]);
    const [loadingInvoices, setLoadingInvoices] = useState(false);
    const [selectedPlanForPayment, setSelectedPlanForPayment] = useState(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [activeReceipt, setActiveReceipt] = useState(null);
    const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);

    const fetchUsage = async () => {
        setLoadingUsage(true);
        try {
            const res = await apiClient.get("/subscription/usage");
            const data = res?.data?.data || res?.data || res;
            if (data?.metrics) {
                setUsageData(data);
            }
        } catch (err) {
            console.error("Failed to load usage:", err);
        } finally {
            setLoadingUsage(false);
        }
    };

    const fetchBillingHistory = async () => {
        setLoadingInvoices(true);
        try {
            const res = await apiClient.get("/subscription/invoices");
            const data = res?.data?.data || res?.data || [];
            if (Array.isArray(data)) {
                setInvoices(data);
            }
        } catch (err) {
            console.error("Failed to load invoices:", err);
        } finally {
            setLoadingInvoices(false);
        }
    };

    useEffect(() => {
        fetchUsage();
        fetchBillingHistory();
    }, []);

    const handleInitiatePlanPayment = (tier) => {
        const normalizedTarget = (tier.key || "").toLowerCase();
        const normalizedCurrent = (planKey || "").toLowerCase();
        if (normalizedTarget === normalizedCurrent) return;

        setSelectedPlanForPayment(tier);
        setIsPaymentModalOpen(true);
    };

    const handlePaymentSuccess = async ({ planKey: newKey, billingInterval, receipt }) => {
        try {
            await refreshEntitlements();

            if (refreshOrganization) {
                await refreshOrganization();
            }

            await Promise.all([fetchUsage(), fetchBillingHistory()]);

            setSuccessMessage(
                `Payment verified! Successfully activated ${newKey.toUpperCase()} plan (${billingInterval === "yearly" ? "Annual" : "Monthly"}). Tax invoice ${receipt?.invoiceNumber || ""} generated.`
            );
        } catch (err) {
            console.error("Error refreshing state after payment:", err);
        }
    };

    const handleViewInvoiceReceipt = (inv) => {
        setActiveReceipt({
            receiptNumber: inv.invoice_number,
            capturedAt: inv.paid_at || inv.created_at,
            total_amount: inv.amount,
            paid_amount: inv.amount,
            currency: inv.currency || "INR",
            organization: {
                name: organization?.name || "OpsPilot Workspace",
            },
            customer: {
                name: user?.fullName || user?.name || "Workspace Admin",
                email: user?.email,
            },
            items: [
                {
                    description: `OpsPilot Subscription (${inv.invoice_number})`,
                    amount: inv.amount,
                },
            ],
            notes: `Billing cycle: ${new Date(inv.billing_period_start).toLocaleDateString()} to ${new Date(inv.billing_period_end).toLocaleDateString()}`,
        });
        setIsReceiptModalOpen(true);
    };

    const metrics = usageData?.metrics || [];

    return (
        <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-4 sm:p-4 lg:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <div className="flex items-center gap-2">
                        <CreditCard className="w-6 h-6 text-violet-700 dark:text-violet-300" />
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">
                            Subscription & Plan Management
                        </h1>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Select plans, make monthly or yearly payments via Razorpay Gateway, and manage billing invoices.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Current Plan:</span>
                    <Badge variant="violet" size="md" className="uppercase font-bold tracking-wide">
                        {planName} ({status})
                    </Badge>
                </div>
            </div>
            {successMessage && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm flex items-center justify-between shadow-xl shadow-emerald-950/40 animate-in fade-in">
                    <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                        <span className="font-medium">{successMessage}</span>
                    </div>
                    <button onClick={() => setSuccessMessage(null)} className="text-emerald-700 dark:text-emerald-300 hover:text-slate-900 dark:hover:text-white cursor-pointer p-1">
                        ✕
                    </button>
                </div>
            )}
            {errorMessage && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-500/60 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between shadow-xl shadow-rose-950/40 animate-in fade-in">
                    <span className="font-medium">{errorMessage}</span>
                    <button onClick={() => setErrorMessage(null)} className="text-rose-700 dark:text-rose-300 hover:text-slate-900 dark:hover:text-white cursor-pointer p-1">
                        ✕
                    </button>
                </div>
            )}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Layers className="w-4 h-4 text-violet-700 dark:text-violet-300" /> Resource Quotas & Usage
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Real-time tracking of current utilization against your {planName} tier limits.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={fetchUsage} loading={loadingUsage} icon={RefreshCw}>
                        Refresh Usage
                    </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    {metrics.slice(0, 4).map((m) => {
                        const current = m.current || 0;
                        const limit = m.limit;
                        const percent = limit ? Math.min(100, Math.round((current / limit) * 100)) : 0;
                        const isWarning = percent >= 80;

                        return (
                            <div key={m.key} className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-500 dark:text-slate-400 font-medium">{m.label}</span>
                                    <span className={`font-bold ${isWarning ? "text-amber-800" : "text-slate-900 dark:text-white"}`}>
                                        {current} / {limit !== null ? limit : "Unlimited"}
                                    </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-500 ${
                                            percent >= 90 ? "bg-rose-500" : isWarning ? "bg-amber-500" : "bg-gradient-to-r from-blue-500 to-violet-500"
                                        }`}
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 text-right">
                                    {limit ? `${percent}% utilized` : "No limit"}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 pt-4">
                <div className="flex items-center gap-3">
                    <span
                        className={`text-sm font-semibold transition-colors ${
                            !isAnnual ? "text-white font-bold" : "text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        Monthly Billing
                    </span>
                    <button type="button" onClick={() => setIsAnnual(!isAnnual)} aria-label="Toggle annual billing"
                        className="relative w-14 h-7 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-0.5 transition-colors focus:outline-none cursor-pointer"
                    >
                        <div
                            className={`w-5 h-5 rounded-full bg-violet-500 shadow-md transform transition-transform ${
                                isAnnual ? "translate-x-7" : "translate-x-0.5"
                            }`}
                        />
                    </button>
                    <div className="flex items-center gap-2">
                        <span
                            className={`text-sm font-semibold transition-colors ${
                                isAnnual ? "text-white font-bold" : "text-slate-500 dark:text-slate-400"
                            }`}
                        >
                            Annual Billing
                        </span>
                        <Badge variant="emerald" size="sm" className="font-bold">
                            Save 20% (2 Months Free)
                        </Badge>
                    </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Switch between monthly payments or save 2 months free with annual billing.
                </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {TIERS.map((tier) => {
                    const isCurrent = (planKey || "").toLowerCase() === tier.key.toLowerCase();
                    const price = isAnnual ? Math.round(tier.yearlyPrice / 12) : tier.monthlyPrice;

                    return (
                        <div key={tier.key}
                            className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between relative transition-all duration-300 ${
                                isCurrent ? "bg-gradient-to-b from-violet-50 via-white to-white dark:from-violet-950/40 dark:via-slate-900 dark:to-slate-950 border-2 border-violet-500 shadow-xl shadow-violet-500/10" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                            }`}
                        >
                            {tier.badge && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                                    <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-md">
                                        {tier.badge}
                                    </span>
                                </div>
                            )}
                            <div>
                                <div className="flex items-baseline justify-between mb-2">
                                    <h3 className="text-xl font-bold text-slate-900 dark:text-white font-heading">{tier.name}</h3>
                                    {isCurrent && (
                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                            Current Active
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 min-h-[36px]">{tier.description}</p>
                                <div className="my-6 pb-6 border-b border-slate-200 dark:border-slate-800">
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                                            ₹{price.toLocaleString()}
                                        </span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">/ month</span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        {isAnnual ? `Billed annually at ₹${tier.yearlyPrice.toLocaleString()}` : "Billed monthly, cancel anytime"}
                                    </div>
                                </div>
                                <div className="space-y-4 mb-6">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Resource Limits
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                            {tier.limits.technicians}
                                        </div>
                                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                            {tier.limits.jobs}
                                        </div>
                                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                            {tier.limits.customers}
                                        </div>
                                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                            {tier.limits.storage}
                                        </div>
                                    </div>
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                                        Included Features
                                    </div>
                                    <div className="space-y-2">
                                        {tier.features.map((feat, idx) => (
                                            <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                                                <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                                                <span>{feat}</span>
                                            </div>
                                        ))}
                                    </div>
                                    {tier.locked.length > 0 && (
                                        <>
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">
                                                Not Included
                                            </div>
                                            <div className="space-y-1.5 opacity-60">
                                                {tier.locked.map((lock, idx) => (
                                                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                                                        <span className="w-4 h-4 text-center shrink-0 text-slate-600 dark:text-slate-300 font-bold">✕</span>
                                                        <span>{lock}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                                {isCurrent ? (
                                    <Button variant="outline" size="md" disabled className="w-full border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 opacity-90 cursor-default" >
                                        Current Plan Active
                                    </Button>
                                ) : (
                                    <Button variant="primary" size="md" onClick={() => handleInitiatePlanPayment(tier)} iconRight={ArrowRight}
                                        className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 border-none font-semibold shadow-lg shadow-violet-600/30 cursor-pointer"
                                    >
                                        Pay & Switch to {tier.name}
                                    </Button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-blue-700 dark:text-blue-300" /> Subscription Invoices & Payment History
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Automated GST tax invoices and settlement history generated by OpsPilot Payment Gateway.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={fetchBillingHistory} loading={loadingInvoices} icon={RefreshCw}>
                        Refresh Invoices
                    </Button>
                </div>
                {invoices.length === 0 ? (
                    <div className="p-5 text-center text-slate-500 dark:text-slate-400 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <FileText className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                        No past subscription invoices yet. Your next invoice will automatically appear here.
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
                            <thead className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                    <th className="py-3 px-4">Invoice #</th>
                                    <th className="py-3 px-4">Billing Period</th>
                                    <th className="py-3 px-4">Amount</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4">Date Paid</th>
                                    <th className="py-3 px-4 text-right">Receipt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                                            {inv.invoice_number}
                                        </td>
                                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                                            {inv.billing_period_start && inv.billing_period_end ? (
                                                <span>
                                                    {new Date(inv.billing_period_start).toLocaleDateString()} —{" "}
                                                    {new Date(inv.billing_period_end).toLocaleDateString()}
                                                </span>
                                            ) : (
                                                "Active Period"
                                            )}
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                                            ₹{parseFloat(inv.amount).toLocaleString()}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                                <Check className="w-3 h-3" /> {inv.status || "PAID"}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                                            {inv.paid_at || inv.created_at
                                                ? new Date(inv.paid_at || inv.created_at).toLocaleDateString("en-IN", {
                                                    day: "numeric",
                                                    month: "short",
                                                    year: "numeric",
                                                  })
                                                : "—"}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <button onClick={() => handleViewInvoiceReceipt(inv)}
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-700 hover:underline cursor-pointer"
                                            >
                                                <span>View Receipt</span>
                                                <ExternalLink className="w-3 h-3" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <SubscriptionPaymentModal isOpen={isPaymentModalOpen} onClose={() => setIsPaymentModalOpen(false)} plan={selectedPlanForPayment} initialBillingInterval={isAnnual ? "yearly" : "monthly"} user={user} organization={organization} onPaymentSuccess={handlePaymentSuccess}/>
            <PaymentReceiptModal isOpen={isReceiptModalOpen} onClose={() => setIsReceiptModalOpen(false)} receipt={activeReceipt}/>
        </div>
    );
};

export default SubscriptionSettings;