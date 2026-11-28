import React, { useState, useEffect } from "react";
import { Beaker, RefreshCw, CheckCircle, Clock, AlertTriangle, XCircle, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { platformService } from "../../../services/platformService";
import { Button, Alert } from "../../../components/ui";

export const DemoWorkspaces = () => {
    const [demoOrgs, setDemoOrgs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchDemos = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getDemoOrganizations();
            setDemoOrgs(res.data || []);
        } catch (err) {
            setError(err.message || "Failed to load demo organizations");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDemos();
    }, []);

    const getSubStatusBadge = (status) => {
        switch (status) {
            case "ACTIVE":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                        <CheckCircle className="w-3 h-3" /> Active
                    </span>
                );
            case "TRIALING":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                        <Clock className="w-3 h-3" /> Trialing
                    </span>
                );
            case "PAST_DUE":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                        <AlertTriangle className="w-3 h-3" /> Past Due
                    </span>
                );
            case "CANCELLED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                        <XCircle className="w-3 h-3" /> Cancelled
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">No Sub</span>
                );
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Beaker className="w-6 h-6 text-violet-700 dark:text-violet-300" />Industry Demo Workspaces
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Pre-seeded vertical tenants representing diverse real-world subscription stages, service jobs, and assets.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchDemos} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {loading ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading demo workspaces...
                </div>
            ) : demoOrgs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">No demo workspaces found. Run the demo database seed.</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {demoOrgs.map((org) => (
                        <div key={org.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors space-y-4">
                            <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                    <span className="text-xs px-2 py-0.5 rounded font-mono bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/70">{org.businessTypeName || org.businessTypeKey}</span>
                                    {getSubStatusBadge(org.subscriptionStatus)}
                                </div>
                                <h3 className="font-semibold text-slate-900 dark:text-white text-base truncate" title={org.name}>{org.name}</h3>
                                <p className="text-xs font-mono text-gray-500 dark:text-slate-400 truncate">{org.slug}</p>
                                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500 dark:text-slate-400">Plan:</span>
                                        <span className="text-slate-900 dark:text-white font-medium">{org.planName || "None"}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500 dark:text-slate-400">Owner:</span>
                                        <span className="text-slate-700 dark:text-slate-200 truncate [140px]">{org.ownerEmail || "—"}</span>
                                    </div>
                                    {org.trialEndAt && org.subscriptionStatus === "TRIALING" && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-500 dark:text-slate-400">Trial Ends:</span>
                                            <span className="text-blue-700 dark:text-blue-300 font-medium">{new Date(org.trialEndAt).toLocaleDateString()}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                <Link to={`/platform/organizations/${org.id}`}
                                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/50 hover:bg-violet-100 border border-violet-200 dark:border-violet-800/70 transition-colors"
                                >
                                    Manage Tenant <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DemoWorkspaces;