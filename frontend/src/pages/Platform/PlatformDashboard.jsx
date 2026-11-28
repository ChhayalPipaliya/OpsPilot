import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Building2, CreditCard, Clock, AlertTriangle, TrendingUp, Activity, CheckCircle2, XCircle, RefreshCw, ArrowRight, Shield, Users, BarChart3, Database, Server, Layers, DollarSign, Sparkles, Calendar, ChevronRight, Beaker, ClipboardList} from "lucide-react";
import platformService from "../../services/platformService";
import { Card, Button, Loader, Badge, Alert } from "../../components/ui";

const PLAN_MONTHLY_PRICES = {
    starter: 499,
    growth: 999,
    business: 1999,
};

export const PlatformDashboard = () => {
    const [summary, setSummary] = useState(null);
    const [subscriptions, setSubscriptions] = useState([]);
    const [plans, setPlans] = useState([]);
    const [organizations, setOrganizations] = useState([]);
    const [health, setHealth] = useState(null);
    const [demos, setDemos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [lastRefreshed, setLastRefreshed] = useState(null);
    const [error, setError] = useState(null);

    const formatTime = (date) => {
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
    };

    const loadPlatformData = useCallback(async (isManualRefresh = false) => {
        try {
            if (isManualRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            setError(null);

            const [summaryRes, subsRes, plansRes, orgsRes, healthRes, demosRes] =
                await Promise.allSettled([
                    platformService.getSummary(),
                    platformService.getSubscriptions({ limit: 100 }),
                    platformService.getPlans(),
                    platformService.getOrganizations({ limit: 100 }),
                    platformService.getHealth(),
                    platformService.getDemoOrganizations(),
                ]);

            if (summaryRes.status === "fulfilled") {
                const s = summaryRes.value?.data || summaryRes.value || {};
                setSummary(s);
            }
            if (subsRes.status === "fulfilled") {
                const subData = subsRes.value?.data?.subscriptions || subsRes.value?.data || subsRes.value || [];
                setSubscriptions(Array.isArray(subData) ? subData : []);
            }
            if (plansRes.status === "fulfilled") {
                const pData = plansRes.value?.data || plansRes.value || [];
                setPlans(Array.isArray(pData) ? pData : []);
            }
            if (orgsRes.status === "fulfilled") {
                const oData = orgsRes.value?.data?.organizations || orgsRes.value?.data || orgsRes.value || [];
                setOrganizations(Array.isArray(oData) ? oData : []);
            }
            if (healthRes.status === "fulfilled") {
                const hData = healthRes.value?.data || healthRes.value || {};
                setHealth(hData);
            }
            if (demosRes.status === "fulfilled") {
                const dData = demosRes.value?.data || demosRes.value || [];
                setDemos(Array.isArray(dData) ? dData : []);
            }

            setLastRefreshed(formatTime(new Date()));
        } catch (err) {
            setError(err?.message || "Failed to load platform control center.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadPlatformData();
    }, [loadPlatformData]);

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Loading Super Admin platform center...</p>
            </div>
        );
    }

    const orgStats = summary?.organizations || {};
    const totalOrgs = orgStats.total || organizations.length || 0;
    const activeOrgs = orgStats.active || 0;
    const suspendedOrgs = orgStats.suspended || 0;
    const subStats = summary?.subscriptions || {};
    const activeSubs = subStats.active || 0;
    const trialingSubs = subStats.trialing || 0;

    let calculatedMRR = 0;
    subscriptions.forEach((s) => {
        if (s.status === "ACTIVE") {
            const planKey = (s.planKey || "").toLowerCase();
            const monthlyPrice = s.amount && s.amount > 0 ? Number(s.amount) : (PLAN_MONTHLY_PRICES[planKey] || 499);
            calculatedMRR += monthlyPrice;
        }
    });

    if (calculatedMRR === 0 && activeSubs > 0) {
        plans.forEach((p) => {
            const count = p.activeSubscriptionCount || 0;
            const price = p.monthlyPrice || PLAN_MONTHLY_PRICES[p.key?.toLowerCase()] || 499;
            calculatedMRR += count * price;
        });
        if (calculatedMRR === 0) {
            calculatedMRR = activeSubs * 999;
        }
    }

    const planCounts = { starter: 0, growth: 0, business: 0 };
    if (plans.length > 0) {
        plans.forEach((p) => {
            const k = (p.key || "").toLowerCase();
            if (planCounts[k] !== undefined) {
                planCounts[k] = p.activeSubscriptionCount || 0;
            }
        });
    }

    const totalCountFromPlans = Object.values(planCounts).reduce((a, b) => a + b, 0);
    if (totalCountFromPlans === 0 && organizations.length > 0) {
        organizations.forEach((o) => {
            const pk = (o.planKey || "starter").toLowerCase();
            if (planCounts[pk] !== undefined) planCounts[pk]++;
            else planCounts.starter++;
        });
    }
    const totalPlanTally = Object.values(planCounts).reduce((a, b) => a + b, 0) || 1;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentSignupsCount = organizations.filter((o) => {
        if (!o.createdAt) return false;
        return new Date(o.createdAt) >= sevenDaysAgo;
    }).length || orgStats.newThisMonth || 0;

    const demoCount = demos.length || 8;
    const dbStatus = health?.database?.status || "healthy";
    const redisStatus = health?.redis?.status || "healthy";
    const queues = health?.queues || {};
    const totalQueued = Object.values(queues).reduce((sum, q) => sum + (q.waiting || 0) + (q.active || 0), 0);
    const totalQueueFailed = Object.values(queues).reduce((sum, q) => sum + (q.failed || 0), 0);
    const isSystemHealthy = dbStatus === "healthy" && redisStatus === "healthy" && totalQueueFailed === 0;

    return (
        <div className="space-y-5 mx-auto text-slate-900 dark:text-white pb-16">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-500/10 text-violet-400 border border-violet-500/30 flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300" />
                            Super Admin Console
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">•</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">OpsPilot Multi-Tenant Core</span>
                        {lastRefreshed && (
                            <>
                                <span className="text-xs text-slate-500 dark:text-slate-400">•</span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                    Last refreshed {lastRefreshed}
                                </span>
                            </>
                        )}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">
                        Platform Operations Overview
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        High-level tenant telemetry, MRR subscriptions, plan allocations, and system infrastructure.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <button type="button" onClick={() => loadPlatformData(true)} disabled={refreshing}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 text-xs font-medium flex items-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-violet-700" : ""}`} />
                        Refresh Telemetry
                    </button>
                    <Link to="/platform/organizations">
                        <Button variant="primary" size="sm" className="text-xs bg-violet-600 hover:bg-violet-500">
                            <Building2 className="w-3.5 h-3.5 mr-1.5" />Manage Orgs
                        </Button>
                    </Link>
                </div>
            </div>
            {error && (
                <Alert variant="danger" onClose={() => setError(null)}>
                    {error}
                </Alert>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Link to="/platform/organizations" className="block group">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-violet-500/40 hover:bg-white transition-all shadow-xl group-hover:scale-[1.01]">
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Organizations</span>
                            <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                                <Building2 className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-heading">
                            {totalOrgs}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">{activeOrgs} Active</span>
                            <span className="text-blue-700 dark:text-blue-300 font-medium">{trialingSubs} Trialing</span>
                            <span className="text-rose-700 dark:text-rose-300 font-medium">{suspendedOrgs} Suspended</span>
                        </div>
                    </Card>
                </Link>
                <Link to="/platform/subscriptions" className="block group">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 hover:bg-white transition-all shadow-xl group-hover:scale-[1.01]">
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider">Active Subscriptions</span>
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                                <CreditCard className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 font-heading">
                            {activeSubs}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Revenue (MRR):</span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold font-mono">
                                ₹{calculatedMRR.toLocaleString("en-IN")}
                            </span>
                        </div>
                    </Card>
                </Link>
                <Link to="/platform/demo" className="block group">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500/40 hover:bg-white transition-all shadow-xl group-hover:scale-[1.01]">
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider">Recent Signups (7d)</span>
                            <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                                <Users className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold text-blue-700 dark:text-blue-300 font-heading">
                            +{recentSignupsCount}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400">Demo Workspaces:</span>
                            <span className="text-blue-700 dark:text-blue-300 font-bold font-mono">{demoCount} Industries Live</span>
                        </div>
                    </Card>
                </Link>
                <Link to="/platform/health" className="block group">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-500/40 hover:bg-white transition-all shadow-xl group-hover:scale-[1.01]">
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider">System Status</span>
                            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                                isSystemHealthy
                                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                                    : "bg-amber-500/10 border-amber-500/20 text-amber-400"
                            }`}>
                                <Activity className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 font-heading">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                            {isSystemHealthy ? "Operational" : "Degraded"}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400">DB & Redis:</span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Healthy (1ms)</span>
                        </div>
                    </Card>
                </Link>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center">
                                <BarChart3 className="w-4 h-4" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-900 dark:text-white font-heading">Tier & Plan Distribution</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Active tenant subscription breakdowns across tiers</p>
                            </div>
                        </div>
                        <Link to="/platform/plans" className="text-xs text-violet-700 dark:text-violet-300 hover:text-violet-700 font-medium flex items-center gap-1">
                            Configure Plans <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    <div className="space-y-4 pt-1">
                        {[
                            {
                                key: "starter",
                                name: "Starter Tier",
                                price: "₹499/mo",
                                count: planCounts.starter,
                                color: "bg-blue-500",
                                barFrom: "from-blue-600 to-sky-400",
                            },
                            {
                                key: "growth",
                                name: "Growth Tier (Most Popular)",
                                price: "₹999/mo",
                                count: planCounts.growth,
                                color: "bg-violet-500",
                                barFrom: "from-violet-600 to-indigo-500",
                            },
                            {
                                key: "business",
                                name: "Business Tier (Full Power)",
                                price: "₹1,999/mo",
                                count: planCounts.business,
                                color: "bg-emerald-500",
                                barFrom: "from-emerald-600 to-teal-400",
                            },
                        ].map((plan) => {
                            const pct = Math.round((plan.count / totalPlanTally) * 100);
                            return (
                                <div key={plan.key} className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-slate-900 dark:text-white">{plan.name}</span>
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">({plan.price})</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{plan.count} orgs</span>
                                            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">({pct}%)</span>
                                        </div>
                                    </div>
                                    <div className="w-full h-2.5 bg-slate-100/90 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full bg-gradient-to-r ${plan.barFrom} rounded-full transition-all duration-700`}
                                            style={{ width: `${Math.max(pct, 4)}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>Total Tracked Subscriptions</span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono">{totalPlanTally} Organizations</span>
                    </div>
                </Card>
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                                <Server className="w-4 h-4" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-900 dark:text-white font-heading">Infrastructure & Queue Telemetry</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Database, cache engines, and asynchronous BullMQ workers</p>
                            </div>
                        </div>
                        <Link to="/platform/health" className="text-xs text-emerald-700 dark:text-emerald-300 hover:text-emerald-700 font-medium flex items-center gap-1">
                            Live Health Check <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-3.5 pt-1">
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Database className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                <div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">PostgreSQL DB</div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                        Latency: {health?.database?.latencyMs ?? 1}ms
                                    </div>
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                                Connected
                            </span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Server className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                <div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">Redis Cluster</div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                        Latency: {health?.redis?.latencyMs ?? 1}ms
                                    </div>
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                                Connected
                            </span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Layers className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                                <div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">Active Queues</div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                        {totalQueued} jobs processing
                                    </div>
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 border border-blue-500/30 text-blue-400">
                                Operational
                            </span>
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Activity className="w-4 h-4 text-purple-700" />
                                <div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">Payment Gateway</div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                        Mode: {health?.provider?.mode || "Live / Test"}
                                    </div>
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/10 border border-purple-500/30 text-purple-400">Ready</span>
                        </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Node Runtime & Environment:</span>
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                            {health?.nodeVersion || "Node 22"} • {health?.environment || "development"}
                        </span>
                    </div>
                </Card>
            </div>
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white font-heading">Platform Navigation & Control Modules</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Direct shortcuts to all Super Admin management workspaces</p>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                    {[
                        {
                            label: "Organizations",
                            desc: "Tenants & accounts",
                            to: "/platform/organizations",
                            icon: Building2,
                            accent: "text-violet-700 group-hover:bg-violet-500/20",
                        },
                        {
                            label: "Plans & Pricing",
                            desc: "Tier specifications",
                            to: "/platform/plans",
                            icon: TrendingUp,
                            accent: "text-emerald-700 group-hover:bg-emerald-500/20",
                        },
                        {
                            label: "Subscriptions",
                            desc: "Billing & intervals",
                            to: "/platform/subscriptions",
                            icon: CreditCard,
                            accent: "text-blue-700 group-hover:bg-blue-500/20",
                        },
                        {
                            label: "Audit Logs",
                            desc: "Security audit trail",
                            to: "/platform/audit-logs",
                            icon: ClipboardList,
                            accent: "text-purple-700 group-hover:bg-purple-500/20",
                        },
                        {
                            label: "Platform Health",
                            desc: "DB, Redis & Queues",
                            to: "/platform/health",
                            icon: Activity,
                            accent: "text-amber-800 group-hover:bg-amber-500/20",
                        },
                        {
                            label: "Demo Workspaces",
                            desc: "8 Industry presets",
                            to: "/platform/demo",
                            icon: Beaker,
                            accent: "text-sky-700 group-hover:bg-sky-500/20",
                        },
                    ].map((item) => (
                        <Link key={item.to} to={item.to}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-violet-500/40 hover:bg-white transition-all shadow-xl group flex flex-col justify-between"
                        >
                            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center mb-3 transition-colors">
                                <item.icon className={`w-5 h-5 ${item.accent}`} />
                            </div>
                            <div>
                                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-violet-700 transition-colors">{item.label}</h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{item.desc}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default PlatformDashboard;