import React, { useState, useEffect } from "react";
import { Building2, ArrowLeft, PauseCircle, PlayCircle, Clock, RefreshCw, Users, CreditCard, Shield, BarChart2, Activity, ChevronRight, X, AlertTriangle } from "lucide-react";
import { useParams, Link } from "react-router-dom";
import platformService from "../../../services/platformService";
import { toast } from "../../../utils/toast";

const SubStatusBadge = ({ status }) => {
    const map = {
        ACTIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
        TRIALING: "bg-blue-500/15 text-blue-400 border-blue-500/30",
        PAST_DUE: "bg-amber-500/15 text-amber-400 border-amber-500/30",
        EXPIRED: "bg-red-500/15 text-red-400 border-red-500/30",
        CANCELLED: "bg-gray-500/15 text-gray-500 border-gray-600/30",
    };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${map[status] || "bg-gray-700 text-slate-500 dark:text-slate-400 border-gray-600"}`}>{status || "—"}</span>
    );
};

const InfoRow = ({ label, value, mono = false }) => (
    <div className="flex justify-between items-center py-2.5 border-b border-slate-200 dark:border-slate-800 last:border-0">
        <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`text-sm font-medium text-white ${mono ? "font-mono text-xs" : ""}`}>{value || "—"}</span>
    </div>
);

const UsageBar = ({ label, used, limit }) => {
    const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const color = pct >= 90 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500";
    return (
        <div className="py-2">
            <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-500 dark:text-slate-400">{label}</span>
                <span className="text-slate-900 dark:text-white font-semibold">
                    {used}<span className="text-gray-500 dark:text-slate-400">/{limit ?? "∞"}</span>
                </span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

const TABS = ["Overview", "Subscription", "Usage", "Entitlements", "Audit"];
export const OrganizationDetail = () => {
    const { id } = useParams();
    const [org, setOrg] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [tab, setTab] = useState("Overview");
    const [actionLoading, setActionLoading] = useState(false);
    const [suspendDialog, setSuspendDialog] = useState(false);
    const [trialDialog, setTrialDialog] = useState(false);
    const [suspendReason, setSuspendReason] = useState("");
    const [trialDays, setTrialDays] = useState(7);
    const [trialReason, setTrialReason] = useState("");
    const [auditLogs, setAuditLogs] = useState([]);

    const loadOrg = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await platformService.getOrganization(id);
            setOrg(res.data);
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load organization");
        } finally {
            setLoading(false);
        }
    };

    const loadAuditLogs = async () => {
        try {
            const res = await platformService.getAuditLogs({
                organizationId: id,
                limit: 20,
            });
            setAuditLogs(res.data?.logs || []);
        } catch  { }
    };

    useEffect(() => {
        loadOrg();
        loadAuditLogs();
    }, [id]);

    const handleSuspend = async (e) => {
        e.preventDefault();
        try {
            setActionLoading(true);
            await platformService.suspendOrganization(id, { reason: suspendReason });
            toast.success("Organization suspended");
            setSuspendDialog(false);
            setSuspendReason("");
            loadOrg();
        } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to suspend");
        } finally {
            setActionLoading(false);
        }
    };

    const handleReactivate = async () => {
        try {
            setActionLoading(true);
            await platformService.reactivateOrganization(id, {
                reason: "Admin reactivation",
            });
            toast.success("Organization reactivated");
            loadOrg();
        } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to reactivate");
        } finally {
            setActionLoading(false);
        }
    };

    const handleExtendTrial = async (e) => {
        e.preventDefault();
        try {
            setActionLoading(true);
            await platformService.extendTrial(id, {
                additionalDays: trialDays,
                reason: trialReason,
            });
            toast.success(`Trial extended by ${trialDays} day(s)`);
            setTrialDialog(false);
            setTrialReason("");
            loadOrg();
        } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to extend trial");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="space-y-4 animate-pulse max-w-4xl mx-auto">
                <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded w-48" />
                <div className="h-40 bg-white dark:bg-slate-900 rounded-2xl" />
                <div className="h-80 bg-white dark:bg-slate-900 rounded-2xl" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-10 max-w-4xl mx-auto">
                <p className="text-red-700 dark:text-red-300 font-medium mb-4">{error}</p>
                <button onClick={loadOrg} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-sm font-medium" >Retry</button>
            </div>
        );
    }

    if (!org) return null;

    const usage = org.usage?.current || {};
    const limits = org.usage?.limits || {};

    return (
        <div className="space-y-4 mx-auto">
            <div>
                <Link to="/platform/organizations" className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 transition-colors mb-4">
                    <ArrowLeft className="w-4 h-4" />Back to Organizations
                </Link>
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-violet-600/20 flex items-center justify-center"><Building2 className="w-5 h-5 text-violet-700 dark:text-violet-300" /></div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{org.name}</h1>
                            <p className="text-sm text-gray-500 dark:text-slate-400">{org.slug}</p>
                        </div>
                        {org.status === "SUSPENDED" && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30">SUSPENDED</span>
                        )}
                        {org.isDemo && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30">DEMO</span>
                        )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {org.status === "ACTIVE" && (
                            <>
                                <button onClick={() => setTrialDialog(true)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/20 border border-slate-300 dark:border-slate-700 hover:border-blue-500/40 text-slate-700 dark:text-slate-200 hover:text-blue-400 rounded-lg text-sm font-medium transition-all"
                                >
                                    <Clock className="w-4 h-4" /> Extend Trial
                                </button>
                                <button onClick={() => setSuspendDialog(true)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-red-600/20 border border-slate-300 dark:border-slate-700 hover:border-red-500/40 text-slate-700 dark:text-slate-200 hover:text-red-400 rounded-lg text-sm font-medium transition-all"
                                >
                                    <PauseCircle className="w-4 h-4" /> Suspend
                                </button>
                            </>
                        )}
                        {org.status === "SUSPENDED" && (
                            <button disabled={actionLoading} onClick={handleReactivate}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                {actionLoading ? (
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                ) : (
                                    <PlayCircle className="w-4 h-4" />
                                )}
                                Reactivate
                            </button>
                        )}
                    </div>
                </div>
            </div>
            <div className="flex gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit">
                {TABS.map((t) => (
                    <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t ? "bg-violet-600 text-white shadow-lg shadow-violet-900/40" : "text-slate-500 dark:text-slate-400 hover:text-slate-800" }`}>
                        {t}
                    </button>
                ))}
            </div>
            {tab === "Overview" && (
                <div className="grid md:grid-cols-2 gap-5">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-violet-700 dark:text-violet-300" /> Organization Info
                        </h3>
                        <InfoRow label="Business Type" value={org.businessType?.name} />
                        <InfoRow label="Status" value={org.status} />
                        <InfoRow label="Onboarding" value={org.onboardingCompleted ? "Completed" : "Pending"} />
                        <InfoRow label="Created" value={new Date(org.createdAt).toLocaleDateString()}/>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Users className="w-4 h-4 text-violet-700 dark:text-violet-300" /> Team</h3>
                        <InfoRow label="Owner" value={org.owner?.name || "—"} />
                        <InfoRow label="Owner Email" value={org.owner?.email || "—"} />
                        <InfoRow label="Owner Phone" value={org.owner?.phone || "—"} />
                        <InfoRow label="Active Users" value={org.activeUsers ?? "—"} />
                        <InfoRow label="Technicians" value={org.technicianCount ?? "—"} />
                    </div>
                    {org.status === "SUSPENDED" && org.suspendedReason && (
                        <div className="md:col-span-2 bg-red-500/10 border border-red-500/20 rounded-2xl p-4">
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-300 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-semibold text-red-700 dark:text-red-300">Suspension Reason</p>
                                    <p className="text-sm text-red-200 mt-1">{org.suspendedReason}</p>
                                    <p className="text-xs text-red-700 dark:text-red-300 mt-1">Suspended:{" "}
                                        {org.suspendedAt ? new Date(org.suspendedAt).toLocaleString() : "—"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
            {tab === "Subscription" && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    {org.subscription ? (
                        <>
                            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                                <CreditCard className="w-4 h-4 text-violet-700 dark:text-violet-300" /> SubscriptionDetails
                            </h3>
                            <div className="grid md:grid-cols-2 gap-x-8">
                                <div>
                                    <InfoRow label="Plan" value={`${org.subscription.planName} (${org.subscription.planKey})`}/>
                                    <InfoRow label="Status" value={<SubStatusBadge status={org.subscription.status} />}/>
                                    <InfoRow label="Provider" value={org.subscription.provider} />
                                    <InfoRow label="Billing" value={`${org.subscription.billingInterval} · ₹${org.subscription.amount}`}/>
                                </div>
                                <div>
                                    <InfoRow label="Trial Start" value={org.subscription.trialStartAt ? new Date( org.subscription.trialStartAt ).toLocaleDateString() : "—"}/>
                                    <InfoRow label="Trial End" value={org.subscription.trialEndAt ? new Date( org.subscription.trialEndAt ).toLocaleDateString() : "—"}/>
                                    <InfoRow label="Period End" value={org.subscription.currentPeriodEnd ? new Date( org.subscription.currentPeriodEnd ).toLocaleDateString() : "—"}/>
                                    <InfoRow label="Cancel at Period End" value={org.subscription.cancelAtPeriodEnd ? "Yes" : "No"}/>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-10">
                            <CreditCard className="w-8 h-8 text-gray-700 dark:text-slate-200 mx-auto mb-3" />
                            <p className="text-slate-500 dark:text-slate-400">No subscription found</p>
                        </div>
                    )}
                </div>
            )}
            {tab === "Usage" && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                        <BarChart2 className="w-4 h-4 text-violet-700 dark:text-violet-300" /> Resource Usage
                    </h3>
                    {Object.keys(usage).length > 0 ? (
                        <div className="space-y-1">
                            {Object.entries(usage).map(([key, val]) => (
                                <UsageBar
                                    key = {key}
                                    label = {key
                                        .replace(/_/g, " ")
                                        .replace(/\b\w/g, (l) => l.toUpperCase())}
                                    used = {val || 0}
                                    limit = {limits[key]}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 dark:text-slate-400 text-sm text-center py-8">No usage data available</p>
                    )}
                </div>
            )}
            {tab === "Entitlements" && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-violet-700 dark:text-violet-300" /> Entitlement Overrides</h3>
                    {org.entitlementOverrides?.length > 0 ? (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800">
                                    <th className="text-left py-2 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Feature</th>
                                    <th className="text-left py-2 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Override Limit</th>
                                    <th className="text-left py-2 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Enabled</th>
                                    <th className="text-left py-2 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Reason</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {org.entitlementOverrides.map((e) => (
                                    <tr key={e.id}>
                                        <td className="py-2.5 font-mono text-xs text-violet-700 dark:text-violet-300">{e.featureKey}</td>
                                        <td className="py-2.5 text-slate-900 dark:text-white">{e.overrideLimit ?? "—"}</td>
                                        <td className="py-2.5">{e.isEnabled ? (<span className="text-emerald-700 dark:text-emerald-300">Yes</span>) : (<span className="text-red-700 dark:text-red-300">No</span>)}</td>
                                        <td className="py-2.5 text-slate-500 dark:text-slate-400 text-xs">{e.reason || "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="text-gray-500 dark:text-slate-400 text-sm text-center py-8">No overrides set — using plan defaults</p>
                    )}
                    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <Link to={`/platform/entitlements`} className="text-sm text-violet-700 dark:text-violet-300 hover:text-violet-700 flex items-center gap-1 transition-colors">
                            Manage all entitlements <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>
                </div>
            )}
            {tab === "Audit" && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-violet-700 dark:text-violet-300" />Platform Audit Log</h3>
                    {auditLogs.length > 0 ? (
                        <div className="space-y-2">
                            {auditLogs.map((log) => (
                                <div key={log.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-100/50">
                                    <div className="w-7 h-7 rounded-lg bg-violet-600/20 flex items-center justify-center shrink-0"><Activity className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300" /></div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs font-semibold text-slate-900 dark:text-white font-mono">{log.action}</p>
                                            <p className="text-[10px] text-gray-600 dark:text-slate-300">{new Date(log.createdAt).toLocaleString()}</p>
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{log.adminEmail}</p>
                                        {log.reason && (
                                            <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">"{log.reason}"</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10">
                            <Activity className="w-8 h-8 text-gray-700 dark:text-slate-200 mx-auto mb-2" />
                            <p className="text-gray-500 dark:text-slate-400 text-sm">No audit events for this organization</p>
                        </div>
                    )}
                </div>
            )}
            {suspendDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
                        <div className="flex items-center justify-between px-4 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <PauseCircle className="w-5 h-5 text-red-700 dark:text-red-300" />Suspend Organization
                            </h3>
                            <button onClick={() => setSuspendDialog(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400" ><X className="w-4 h-4" /></button>
                        </div>
                        <form onSubmit={handleSuspend} className="p-4 space-y-4">
                            <textarea value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} rows={3} placeholder="Reason for suspension..."
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none" required
                            />
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setSuspendDialog(false)} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200">Cancel</button>
                                <button type="submit" disabled={actionLoading}
                                    className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
                                >
                                    {actionLoading ? (
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                    ) : null}{" "}
                                    Suspend
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {trialDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
                        <div className="flex items-center justify-between px-4 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2"><Clock className="w-5 h-5 text-blue-700 dark:text-blue-300" /> Extend Trial</h3>
                            <button onClick={() => setTrialDialog(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"><X className="w-4 h-4" /></button>
                        </div>
                        <form onSubmit={handleExtendTrial} className="p-4 space-y-4">
                            <div>
                                <label className="text-sm text-slate-700 dark:text-slate-200 block mb-1.5">Additional Days</label>
                                <input type="number" min={1} max={90} value={trialDays} onChange={(e) => setTrialDays(parseInt(e.target.value, 10))}
                                    className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                />
                            </div>
                            <div>
                                <label className="text-sm text-slate-700 dark:text-slate-200 block mb-1.5">Reason *</label>
                                <input type="text" value={trialReason} onChange={(e) => setTrialReason(e.target.value)} placeholder="e.g. Customer onboarding support" required
                                    className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                                />
                            </div>
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setTrialDialog(false)} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200">Cancel</button>
                                <button type="submit" disabled={actionLoading}
                                    className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
                                >
                                    {actionLoading ? (
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                    ) : null}{" "}
                                    Extend
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default OrganizationDetail;