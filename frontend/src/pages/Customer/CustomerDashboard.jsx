import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarPlus, Clock, Wrench, FileText, Receipt, Activity, Shield, AlertCircle, ArrowRight, RefreshCw, Inbox, Navigation, CreditCard } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { getTradeConfig } from "../../utils/customerPortalConfig";
import { Button, Loader } from "../../components/ui";

export const CustomerDashboard = () => {
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [recentRequests, setRecentRequests] = useState([]);
    const [jobSummary, setJobSummary] = useState({ active: 0, completed: 0 });
    const [enRouteJob, setEnRouteJob] = useState(null);
    const [pendingQuotations, setPendingQuotations] = useState([]);
    const [unpaidInvoices, setUnpaidInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadCustomerData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [ profileRes, reqsRes, activeJobsRes, completedJobsRes, pendingQuotesRes, unpaidInvoicesRes ] = await Promise.allSettled([
                customerPortalService.getProfile(),
                customerPortalService.getRequests({ limit: 4 }),
                customerPortalService.getJobs({ status: "ACTIVE", limit: 5 }),
                customerPortalService.getJobs({ status: "COMPLETED", limit: 1 }),
                customerPortalService.getQuotations({ status: "SENT", limit: 5 }),
                customerPortalService.getInvoices({ status: "UNPAID", limit: 5 }),
            ]);

            if (profileRes.status === "fulfilled" && profileRes.value) {
                setProfile(profileRes.value);
            } else {
                setError("Failed to load customer profile.");
            }

            if (reqsRes.status === "fulfilled" && reqsRes.value?.items) {
                setRecentRequests(reqsRes.value.items);
            }

            if (
                pendingQuotesRes.status === "fulfilled" && pendingQuotesRes.value?.items
            ) {
                setPendingQuotations(pendingQuotesRes.value.items);
            }

            if (
                unpaidInvoicesRes.status === "fulfilled" && unpaidInvoicesRes.value?.items
            ) {
                setUnpaidInvoices(unpaidInvoicesRes.value.items);
            }

            const activeItems = activeJobsRes.status === "fulfilled" ? activeJobsRes.value?.items || [] : [];
            const activeCount = activeJobsRes.status === "fulfilled" ? activeJobsRes.value?.pagination?.total || 0 : 0;
            const completedCount = completedJobsRes.status === "fulfilled" ? completedJobsRes.value?.pagination?.total || 0 : 0;
            setJobSummary({ active: activeCount, completed: completedCount });

            const travellingJob = activeItems.find((j) => j.status === "EN_ROUTE");
            setEnRouteJob(travellingJob || null);
        } catch (err) {
            setError(err.message || "Unable to connect to server. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCustomerData();
    }, []);

    const getStatusBadge = (status) => {
        const s = (status || "NEW").toUpperCase();
        switch (s) {
            case "NEW":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">New</span>
                );
            case "SCHEDULED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 font-mono">Scheduled</span>
                );
            case "CONVERTED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 font-mono">In Dispatch</span>
                );
            case "COMPLETED":
            case "CLOSED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono">Completed</span>
                );
            case "CANCELLED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-mono">Cancelled</span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono">{s}</span>
                );
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading customer operations center...</p>
            </div>
        );
    }
    if (error) {
        return (
            <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-4 shadow-xl">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Unable to Load Dashboard</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                </div>
                <Button variant="outline" size="sm" onClick={loadCustomerData} className="text-xs flex items-center gap-1.5 mx-auto">
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                </Button>
            </div>
        );
    }

    const trade = getTradeConfig(profile?.organization?.businessType);
    const TradeIcon = trade.icon;
    const quickActions = [
        {
            title: "Book a Service",
            description: "Request a technician dispatch or scheduled maintenance",
            icon: CalendarPlus,
            to: "/customer/book",
            primary: true,
            color: "text-blue-700",
            bg: "bg-blue-500/10 border-blue-500/20",
        },
        {
            title: "My Requests",
            description: "Check active service requests and support tickets",
            icon: Clock,
            to: "/customer/requests",
            color: "text-amber-800",
            bg: "bg-amber-500/10 border-amber-500/20",
        },
        {
            title: "My Jobs",
            description: "View ongoing and assigned work orders",
            icon: Wrench,
            to: "/customer/jobs",
            color: "text-emerald-700",
            bg: "bg-emerald-500/10 border-emerald-500/20",
        },
        {
            title: "Quotations",
            description: "Review and approve cost estimates & proposals",
            icon: FileText,
            to: "/customer/quotations",
            color: "text-indigo-700",
            bg: "bg-indigo-500/10 border-indigo-500/20",
        },
        {
            title: "Invoices",
            description: "View billing history and download receipts",
            icon: Receipt,
            to: "/customer/invoices",
            color: "text-purple-700",
            bg: "bg-purple-500/10 border-purple-500/20",
        },
    ];

    const customerName = profile?.name || "Customer";
    const orgName = profile?.organization?.name || "OpsPilot Service Workspace";

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="relative overflow-hidden bg-gradient-to-r from-white via-slate-50 to-blue-50/80 dark:from-slate-900 dark:via-slate-900/90 dark:to-blue-950/40 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                Customer Portal
                            </span>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${trade.badgeBg}`}>
                                <TradeIcon className="w-3.5 h-3.5" />
                                {profile?.organization?.businessTypeName || trade.name}
                            </span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight font-heading">Welcome, {customerName}</h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Service Operations with{" "}
                            <strong className="text-slate-800 dark:text-slate-100">{orgName}</strong>
                        </p>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => navigate("/customer/book")}
                        className="self-start sm:self-auto flex items-center gap-1.5 font-semibold text-xs py-2.5 px-4 shadow-lg shadow-blue-600/20"
                    >
                        <CalendarPlus className="w-4 h-4" />
                        Book a Service
                    </Button>
                </div>
            </div>
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight uppercase text-slate-500 text-[11px] font-mono">Quick Operations</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {quickActions.map((action) => {
                        const Icon = action.icon;
                        return (
                            <div key={action.to} onClick={() => navigate(action.to)}
                                className="group p-4 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-2xl transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 shadow-lg"
                            >
                                <div className="flex items-start justify-between">
                                    <div className={`p-2.5 rounded-xl border ${action.bg} ${action.color}`}><Icon className="w-5 h-5" /></div>
                                    <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-700 transition-colors">{action.title}</h3>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{action.description}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                            <Shield className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Account Summary</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Verified Customer Identity</p>
                        </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono">{profile?.status || "ACTIVE"}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Customer Name</span>
                        <span className="text-slate-800 dark:text-slate-100 font-semibold truncate block mt-0.5">{profile?.name}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Email Address</span>
                        <span className="text-slate-800 dark:text-slate-100 font-mono text-[11px] truncate block mt-0.5">{profile?.email}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Phone Number</span>
                        <span className="text-slate-800 dark:text-slate-100 truncate block mt-0.5">{profile?.phone || "Not recorded"}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Organization</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium truncate block mt-0.5">{orgName}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Business Vertical</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium truncate block mt-0.5">{profile?.organization?.businessTypeName || trade.name}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">Account Role</span>
                        <span className="text-blue-700 dark:text-blue-300 font-mono text-[11px] block mt-0.5">CUSTOMER (Portal Access)</span>
                    </div>
                </div>
            </div>
            {pendingQuotations.length > 0 && (
                <div onClick={() =>
                        navigate(
                            pendingQuotations.length === 1 ? `/customer/quotations/${pendingQuotations[0].id}` : "/customer/quotations",
                        )
                    }
                    className="group flex items-center justify-between bg-gradient-to-r from-amber-50 via-white to-white dark:from-amber-950/60 dark:via-slate-900 dark:to-slate-900 border border-amber-300 dark:border-amber-500/50 hover:border-amber-400/80 rounded-2xl p-4 cursor-pointer transition-all duration-200 shadow-lg shadow-amber-500/5"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex-shrink-0">
                            <FileText className="w-4 h-4 animate-bounce" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quotation Awaiting Review</h3>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">{pendingQuotations.length} Pending</span>
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate mt-0.5">
                                {pendingQuotations.length === 1
                                    ? `Estimate ${pendingQuotations[0].estimate_number} is ready for your approval`
                                    : `You have ${pendingQuotations.length} cost estimates awaiting review & approval`}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 group-hover:text-amber-800 flex-shrink-0">
                        Review Now
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                </div>
            )}
            {unpaidInvoices.length > 0 && (
                <div
                    onClick={() =>
                        navigate(
                            unpaidInvoices.length === 1 ? `/customer/invoices/${unpaidInvoices[0].id}` : "/customer/invoices?status=UNPAID",
                        )
                    }
                    className="group flex items-center justify-between bg-gradient-to-r from-purple-50 via-white to-white dark:from-purple-950/60 dark:via-slate-900 dark:to-slate-900 border border-purple-300 dark:border-purple-500/50 hover:border-purple-400/80 rounded-2xl p-4 cursor-pointer transition-all duration-200 shadow-lg shadow-purple-500/5"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex-shrink-0">
                            <CreditCard className="w-4 h-4 animate-pulse" />
                        </div>-
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Outstanding Invoices</h3>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">{unpaidInvoices.length} Due</span>
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate mt-0.5">
                                {unpaidInvoices.length === 1
                                    ? `Invoice ${unpaidInvoices[0].invoice_number} has a balance of ₹${parseFloat(unpaidInvoices[0].balance_due || unpaidInvoices[0].total_amount).toFixed(2)} due` : `You have ${unpaidInvoices.length} invoices awaiting payment settlement`}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-purple-700 group-hover:text-purple-700 flex-shrink-0">Pay Online
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                </div>
            )}
            {enRouteJob && (
                <div onClick={() => navigate(`/customer/jobs/${enRouteJob.id}`)}
                    className="group flex items-center justify-between bg-gradient-to-r from-blue-50 via-white to-white dark:from-blue-950/60 dark:via-slate-900 dark:to-slate-900 border border-blue-300 dark:border-blue-500/50 hover:border-blue-400/80 rounded-2xl p-4 cursor-pointer transition-all duration-200 shadow-lg shadow-blue-500/5"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex-shrink-0"><Navigation className="w-4 h-4 animate-pulse" /></div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Technician On The Way</h3>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">{enRouteJob.job_number}</span>
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate mt-0.5">
                                {enRouteJob.technician_name ? `${enRouteJob.technician_name} is travelling to your location` : "Live tracking is active for your service job"}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 group-hover:text-blue-700 flex-shrink-0">Track Now
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                </div>
            )}
            {(jobSummary.active > 0 || jobSummary.completed > 0) && (
                <div onClick={() => navigate("/customer/jobs")}
                    className="group flex items-center justify-between bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-200 rounded-2xl p-4 cursor-pointer transition-all duration-200 shadow-xl hover:shadow-emerald-500/5"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400"><Wrench className="w-4 h-4" /></div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">My Jobs</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {jobSummary.active > 0 ? (
                                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{jobSummary.active} active</span>) : ("No active jobs")}
                                {jobSummary.completed > 0 && (
                                    <span className="text-slate-500 dark:text-slate-400"> · {jobSummary.completed} completed</span>
                                )}
                            </p>
                        </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all" />
                </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <Activity className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h3>
                    </div>
                    {recentRequests.length > 0 ? (
                        <div className="space-y-2.5">
                            {recentRequests.slice(0, 3).map((req) => (
                                <div key={req.id} onClick={() => navigate(`/customer/requests/${req.id}`)}
                                    className="p-3 bg-slate-50 dark:bg-slate-950 hover:bg-white dark:hover:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors space-y-1"
                                >
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-mono font-bold text-blue-700 dark:text-blue-300">{req.request_number}</span>
                                        <span className="text-slate-500 dark:text-slate-400 font-mono text-[10px]">{new Date(req.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-xs text-slate-800 dark:text-slate-100 font-medium truncate">{req.title}</p>
                                    <div className="flex items-center gap-2 pt-0.5">{getStatusBadge(req.status)}</div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-8 text-center flex flex-col items-center justify-center space-y-2 text-slate-500 dark:text-slate-400">
                            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400"><Activity className="w-5 h-5" /></div>
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">No service activity yet</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">Updates on service requests, scheduled appointments, and job progress will appear here.</p>
                        </div>
                    )}
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <Inbox className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Service Requests</h3>
                            </div>
                            {recentRequests.length > 0 && (
                                <button onClick={() => navigate("/customer/requests")} className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 font-semibold flex items-center gap-1">
                                    View All ({recentRequests.length})
                                </button>
                            )}
                        </div>
                        {recentRequests.length > 0 ? (
                            <div className="space-y-2.5 pt-1">
                                {recentRequests.slice(0, 2).map((req) => (
                                    <div key={req.id} onClick={() => navigate(`/customer/requests/${req.id}`)}
                                        className="p-3 bg-slate-50 dark:bg-slate-950 hover:bg-white rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors flex items-center justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <span className="font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300 block">{req.request_number}</span>
                                            <span className="text-xs text-slate-800 dark:text-slate-100 font-medium truncate block">{req.title}</span>
                                        </div>
                                        {getStatusBadge(req.status)}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-6 text-center flex flex-col items-center justify-center space-y-2 text-slate-500 dark:text-slate-400">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400"><Clock className="w-5 h-5" /></div>
                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">No service requests yet</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">Need routine maintenance, diagnostics, or repairs? Submit your first service request.</p>
                            </div>
                        )}
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => navigate("/customer/book")} className="w-full text-xs font-semibold py-2 flex items-center justify-center gap-1.5 mt-3">
                        <CalendarPlus className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />Book a Service
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default CustomerDashboard;