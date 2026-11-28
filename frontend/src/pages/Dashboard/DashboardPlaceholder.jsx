import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layers, CheckCircle2, Sliders, Wrench, Activity, RefreshCw, Sparkles, ShieldCheck} from "lucide-react";
import { Card, Button, Alert, Loader } from "../../components/ui";
import { DynamicServiceForm } from "../../components/dynamic/DynamicServiceForm";
import { WorkflowStepList } from "../../components/dynamic/WorkflowStepList";
import { configService } from "../../services/configService";
import { useAuth } from "../../context/AuthContext";

export const DashboardPlaceholder = () => {
    const navigate = useNavigate();
    const { user, organization, logout } = useAuth();
    const [config, setConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState("services");

    useEffect(() => {
        fetchConfig();
    }, []);

    const fetchConfig = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await configService.getBusinessConfig();
            setConfig(data);
        } catch (err) {
            setError(err.message || "Failed to load business configuration.");
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading your business workspace configuration...</p>
            </div>
        );
    }

    const org = config?.organization;
    const businessType = config?.businessType;
    const settings = config?.settings;
    const services = config?.services || [];
    const customFields = config?.customFields || [];
    const workflow = config?.workflows;

    return (
        <div className="max-w-6xl mx-auto px-4 pt-28 sm:pt-32 pb-12 space-y-5 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Phase 3 Ready
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">•</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">Multi-Tenant Workspace</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">{org?.name || organization?.name || "Your Service Business"}</h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Powered by OpsPilot Configuration Engine — Single-app architecture with trade-specific dynamic fields.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="outline" size="sm" onClick={() => navigate("/onboarding")} icon={Sliders} className="text-xs border-slate-300 dark:border-slate-700">Review Onboarding</Button>
                    <Button variant="ghost" size="sm" onClick={fetchConfig} icon={RefreshCw} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">Sync Config</Button>
                </div>
            </div>
            {error && (
                <Alert variant="error" title="Configuration Warning" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Industry Trade</span>
                        <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 flex items-center justify-center"><Layers className="w-4 h-4" /></div>
                    </div>
                    <p className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{businessType?.name || "N/A"}</p>
                    <span className="text-[11px] text-blue-700 dark:text-blue-300 font-mono">{businessType?.key}</span>
                </Card>
                <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Active Services</span>
                        <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"><Wrench className="w-4 h-4" /></div>
                    </div>
                    <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tracking-tight">{services.filter((s) => s.is_enabled).length} / {services.length}</p>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Configured in catalog</span>
                </Card>
                <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Dynamic Fields</span>
                        <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center"><Sparkles className="w-4 h-4" /></div>
                    </div>
                    <p className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{customFields.length} Fields</p>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Driven from DB schema</span>
                </Card>
                <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Workflow Pipeline</span>
                        <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 flex items-center justify-center"><Activity className="w-4 h-4" /></div>
                    </div>
                    <p className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{workflow?.steps?.length || 0} Stages</p>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Standard trade sequence</span>
                </Card>
            </div>
            <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
                    <button type="button" onClick={() => setActiveTab("services")}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${activeTab === "services"
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                    >
                        Configured Services ({services.length})
                    </button>
                    <button type="button" onClick={() => setActiveTab("form")}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${activeTab === "form"
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                    >
                        <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />Dynamic Service Form & Fields Tester
                    </button>
                    <button type="button" onClick={() => setActiveTab("workflow")}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${activeTab === "workflow"
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                    >
                        Workflow Sequence ({workflow?.steps?.length || 0})
                    </button>
                </div>
                {activeTab === "services" && (
                    <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">Services Initialized for {businessType?.name}</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Prices, durations, and active states configured during onboarding.</p>
                            </div>
                            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-800">Currency: {settings?.currency || "INR"} (₹)</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {services.map((svc) => (
                                <div key={svc.id}
                                    className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${svc.is_enabled
                                        ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                                        : "bg-slate-50 dark:bg-slate-900/70 border-slate-900 opacity-50"
                                    }`}
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-semibold text-slate-900 dark:text-white">{svc.name}</span>
                                            {svc.is_enabled ? (
                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">Active</span>
                                            ) : (
                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">Disabled</span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{svc.description}</p>
                                        <span className="text-[10px] text-blue-700 dark:text-blue-300 font-mono">Category: {svc.category_name || "General"}</span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-sm font-bold text-slate-900 dark:text-white font-mono block">₹{svc.price || svc.base_price}</span>
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{svc.estimated_duration_minutes || 60} mins</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>
                )}
                {activeTab === "form" && (
                    <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800">
                        <DynamicServiceForm services={services.filter((s) => s.is_enabled)} customFields={customFields}/>
                    </Card>
                )}
                {activeTab === "workflow" && (
                    <Card variant="glass" className="p-4 border-slate-200 dark:border-slate-800">
                        <WorkflowStepList workflow={workflow} />
                    </Card>
                )}
            </div>
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                        <span className="font-bold text-slate-900 dark:text-white block">Phase 3 Verification Milestone Passed</span>
                        <span className="text-slate-700 dark:text-slate-200">Database schema, 8 industry defaults, onboarding wizard, and dynamic configuration engine are active.</span>
                    </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 self-end sm:self-center">Next: Phase 4 Dashboard & Jobs</span>
            </div>
        </div>
    );
};

export default DashboardPlaceholder;