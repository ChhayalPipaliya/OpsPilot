import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
    TrendingUp, CreditCard, ShieldCheck, Wrench, Users, ArrowUpRight, 
    ChevronRight, MapPin, Sparkles, SlidersHorizontal, Receipt, Wallet, 
    CheckCircle2, Clock, AlertTriangle, ArrowRight, Building2, BarChart3,
    DollarSign, Activity, FileSpreadsheet, Star
} from "lucide-react";
import { Card, Button } from "../../components/ui";
import { StatusBadge, PriorityBadge } from "../../components/operations";

export const OwnerDashboard = ({ 
    metrics, 
    upcomingJobs, 
    recentRequests, 
    recentCustomers, 
    recentInvoices = [],
    ratingsData, 
    organization,
    onRefresh 
}) => {
    const navigate = useNavigate();

    // Real organization-scoped aggregates from backend dashboardService
    const activeJobs = Number(metrics?.activeJobs ?? 0);
    const completedToday = Number(metrics?.completedToday ?? 0);
    const totalCustomers = Number(metrics?.totalCustomers ?? 0);
    const activeTechnicians = Number(metrics?.activeTechnicians ?? 0);

    const monthlyRevenue = Number(metrics?.totalRevenue ?? 0);
    const pendingReceivables = Number(metrics?.pendingPayments ?? 0);
    const unpaidInvoiceCount = Number(metrics?.unpaidInvoiceCount ?? 0);
    const activeContracts = Number(metrics?.activeAmcs ?? 0);
    const expiringAmcs = Number(metrics?.expiringAmcs ?? 0);
    const planLabel =
        organization?.subscription?.plan_name ||
        organization?.subscriptionPlanName ||
        organization?.planName ||
        "Starter";

    const normalizedInvoices = (Array.isArray(recentInvoices) ? recentInvoices : []).slice(0, 5).map((inv) => ({
        id: inv.id || inv.invoice_number,
        invoiceNumber: inv.invoice_number || inv.id,
        customer: inv.customer_name || inv.customer?.name || "Customer",
        amount: `₹${Number(inv.total_amount ?? 0).toLocaleString("en-IN")}`,
        status: String(inv.status || "PENDING").toUpperCase(),
        date: inv.created_at ? new Date(inv.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "",
        service: inv.job_title || inv.notes || "Service Invoice",
    }));

    return (
        <div className="space-y-5 text-left animate-in fade-in duration-200">
            {/* Owner Role Welcome Banner */}
            <div className="p-4 sm:p-4 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-xl relative overflow-hidden">
                <div className="absolute right-0 top-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="space-y-1.5 max-w-2xl">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/20">
                                👑 Business Owner Console
                            </span>
                            <span className="text-xs text-blue-200/80 font-mono">
                                Organization: <strong>{organization?.name || "Apex Cooling Services"}</strong>
                            </span>
                            <span className="text-xs text-blue-200/60">•</span>
                            <span className="text-xs text-emerald-300 font-medium flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> {planLabel} Plan Active
                            </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading text-white">
                            Executive Financial & Business Control
                        </h2>
                        <p className="text-xs sm:text-sm text-blue-100/80 leading-relaxed">
                            Monitor cash flow, revenue health, subscription entitlements, technician ROI, and service coverage rules.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => navigate("/settings/subscription")}
                            className="text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer shadow-sm"
                        >
                            <CreditCard className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                            Manage Subscription
                        </Button>
                        <Button 
                            variant="primary" 
                            size="sm" 
                            onClick={() => navigate("/settings/service-area")}
                            className="text-xs bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shadow-md shadow-blue-500/30"
                        >
                            <MapPin className="w-3.5 h-3.5 mr-1.5" />
                            Service Coverage
                        </Button>
                    </div>
                </div>
            </div>

            {/* Financial & Executive KPI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Monthly Revenue</span>
                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800">
                            <TrendingUp className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        ₹{monthlyRevenue.toLocaleString("en-IN")}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
                            <ArrowUpRight className="w-3.5 h-3.5" /> Collected Revenue
                        </span>
                        <Link to="/invoices" className="text-blue-600 dark:text-blue-400 hover:underline font-mono">
                            View Ledger →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Pending Receivables</span>
                        <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800">
                            <Clock className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        ₹{pendingReceivables.toLocaleString("en-IN")}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            {unpaidInvoiceCount} {unpaidInvoiceCount === 1 ? "Invoice" : "Invoices"} Awaiting Payment
                        </span>
                        <Link to="/invoices" className="text-blue-600 dark:text-blue-400 hover:underline">
                            Collect →
                        </Link>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Active AMC Contracts</span>
                        <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {activeContracts}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {expiringAmcs > 0 ? `${expiringAmcs} Expiring in 30d` : "All Contracts Healthy"}
                        </span>
                        <span>Repeat Revenue</span>
                    </div>
                </Card>

                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">Team Productivity</span>
                        <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200/80 dark:border-purple-800">
                            <Activity className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                        {activeJobs} Jobs
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-purple-600 dark:text-purple-400 font-semibold">
                            {activeTechnicians} Technicians in Field
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {completedToday} Done Today
                        </span>
                    </div>
                </Card>
            </div>

            {/* Owner Executive Quick Actions */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Executive Business Actions
                    </h3>
                    <span className="text-xs text-slate-400">Full Administrative Privilege</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <Link 
                        to="/settings/subscription" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <CreditCard className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Subscription & Tier
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Growth Plan active</p>
                    </Link>

                    <Link 
                        to="/settings/service-area" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <MapPin className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Service Coverage
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">50 km max radius</p>
                    </Link>

                    <Link 
                        to="/invoices" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Receipt className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Invoices & Billing
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">GST tax invoices</p>
                    </Link>

                    <Link 
                        to="/reconciliation" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <BarChart3 className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Reconciliation
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Settlement audits</p>
                    </Link>

                    <Link 
                        to="/expenses" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <Wallet className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Expense Claims
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Approve tech payouts</p>
                    </Link>

                    <Link 
                        to="/onboarding" 
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 hover:shadow-md transition-all text-left group"
                    >
                        <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 w-fit mb-3 group-hover:scale-110 transition-transform">
                            <SlidersHorizontal className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                            Workspace Setup
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Profile & trades</p>
                    </Link>
                </div>
            </div>

            {/* Split Grid: Recent Invoicing vs Customer Growth */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Recent Invoicing & Cashflow Activity */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Recent Invoices & Collections
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-mono font-semibold">
                                {normalizedInvoices.length}
                            </span>
                        </div>
                        <Link to="/invoices" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                            View All Invoices <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <Card className="overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
                        {normalizedInvoices.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                No invoices recorded yet for {organization?.name || "this organization"}.
                            </div>
                        ) : normalizedInvoices.map((inv) => (
                            <div key={inv.id} className="p-3.5 sm:p-4 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                                <div className="space-y-1 min-w-0 pr-3">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{inv.invoiceNumber}</span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            inv.status === "PAID" 
                                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                                : inv.status === "OVERDUE" || inv.status === "VOID"
                                                ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                                                : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                                        }`}>
                                            {inv.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">{inv.customer} • {inv.service}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">{inv.date}</p>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="text-sm font-black text-slate-900 dark:text-white font-mono">{inv.amount}</div>
                                    <Link to={`/invoices`} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">
                                        View Details
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </Card>
                </div>

                {/* Customer Retention & Active Contracts */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                Customer Accounts & AMC Health
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-mono font-semibold">
                                {totalCustomers} Total
                            </span>
                        </div>
                        <Link to="/customers" className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold">
                            Customer Directory <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                                    <Star className="w-5 h-5 fill-current" />
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                                        Customer Trust & Ratings
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Based on {ratingsData?.stats?.totalReviews ?? 0} verified post-service reviews
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                    {ratingsData?.stats?.averageRating > 0 ? ratingsData.stats.averageRating.toFixed(1) : "0.0"} ★
                                </div>
                                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    {ratingsData?.stats?.totalReviews > 0 ? "Verified Rating" : "No Reviews Yet"}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">Recent Customer Signups:</h4>
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {(recentCustomers || []).slice(0, 4).map((c) => (
                                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                                        <div>
                                            <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.city || "Mumbai"} • {c.phone}</p>
                                        </div>
                                        <Link to={`/customers/${c.id}`} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">
                                            View Account →
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default OwnerDashboard;
