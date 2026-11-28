import React, { useState, useEffect, useCallback } from "react";
import { Building2, Search, RefreshCw, ChevronLeft, ChevronRight, Eye, PauseCircle, PlayCircle, Clock, X, AlertTriangle, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import platformService from "../../../services/platformService";
import { toast } from "../../../utils/toast";

const STATUS_OPTIONS = [
    { value: "", label: "All Status" },
    { value: "ACTIVE", label: "Active" },
    { value: "SUSPENDED", label: "Suspended" },
];

const OrgStatusBadge = ({ status }) => {
    const map = {
        ACTIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
        SUSPENDED: "bg-red-500/15 text-red-400 border-red-500/30",
        CLOSED: "bg-gray-500/15 text-gray-500 border-gray-600/30",
    };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${map[status] || "bg-gray-700 text-slate-500 dark:text-slate-400 border-gray-600"}`}>
            {status}
        </span>
    );
};

const SubStatusBadge = ({ status }) => {
    const map = {
        ACTIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
        TRIALING: "bg-blue-500/15 text-blue-400 border-blue-500/30",
        PAST_DUE: "bg-amber-500/15 text-amber-400 border-amber-500/30",
        EXPIRED: "bg-red-500/15 text-red-400 border-red-500/30",
        CANCELLED: "bg-gray-500/15 text-gray-500 border-gray-600/30",
        NONE: "bg-gray-700/50 text-gray-500 border-slate-300",
    };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${map[status] || map.NONE}`}>
            {status || "No Sub"}
        </span>
    );
};

const SuspendDialog = ({ org, onClose, onDone }) => {
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!reason.trim()) return;
        try {
            setLoading(true);
            await platformService.suspendOrganization(org.id, { reason });
            toast.success(`${org.name} has been suspended.`);
            onDone();
        } catch (err) {
            toast.error(
                err?.response?.data?.message || "Failed to suspend organization",
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
                <div className="flex items-center justify-between px-4 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <PauseCircle className="w-5 h-5 text-red-700 dark:text-red-300" />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Suspend Organization</h3>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"><X className="w-4 h-4" /></button>
                </div>
                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                        <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-300 mt-0.5 shrink-0" />
                        <p className="text-sm text-red-700 dark:text-red-300">Suspending <strong>{org.name}</strong> will block all tenant users from accessing their workspace.</p>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Reason for suspension <span className="text-red-700 dark:text-red-300">*</span></label>
                        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. Outstanding payment, policy violation..." required
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
                        />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors">Cancel</button>
                        <button type="submit" disabled={loading || !reason.trim()}
                            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                        >
                            {loading ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <PauseCircle className="w-4 h-4" />
                            )}
                            Suspend
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const TrialDialog = ({ org, onClose, onDone }) => {
    const [days, setDays] = useState(7);
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            await platformService.extendTrial(org.id, {
                additionalDays: days,
                reason,
            });
            toast.success(`Trial extended by ${days} day(s) for ${org.name}.`);
            onDone();
        } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to extend trial");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
                <div className="flex items-center justify-between px-4 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-700 dark:text-blue-300" />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Extend Trial</h3>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Extending trial for{" "}<strong className="text-slate-900 dark:text-white">{org.name}</strong></p>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Additional Days</label>
                        <input type="number" min={1} max={90} value={days} onChange={(e) => setDays(parseInt(e.target.value, 10))}
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                        />
                        <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">Maximum 90 days per extension</p>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Reason <span className="text-red-700 dark:text-red-300">*</span></label>
                        <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Sales extension, onboarding support" required
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors">Cancel</button>
                        <button type="submit" disabled={loading || !reason.trim()}
                            className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                        >
                            {loading ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <Clock className="w-4 h-4" />
                            )}
                            Extend Trial
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const AddOrganizationModal = ({ onClose, onDone }) => {
    const [businessTypes, setBusinessTypes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [fetchingOptions, setFetchingOptions] = useState(true);
    const [error, setError] = useState(null);
    const [showPassword, setShowPassword] = useState(false);

    const [form, setForm] = useState({
        name: "",
        businessTypeId: "",
        planKey: "starter",
        trialDays: 14,
        ownerName: "",
        ownerEmail: "",
        ownerPhone: "",
        ownerPassword: "Password@123",
    });

    useEffect(() => {
        const loadOptions = async () => {
            try {
                const btRes = await platformService.getBusinessTypes();
                const activeBt = (btRes.data || []).filter((b) => b.is_active || b.isActive);
                setBusinessTypes(activeBt);
                if (activeBt.length > 0) {
                    setForm((f) => ({ ...f, businessTypeId: activeBt[0].id }));
                }
            } catch  {
                setError("Failed to load business vertical options");
            } finally {
                setFetchingOptions(false);
            }
        };
        loadOptions();
    }, []);

    const generatePassword = () => {
        const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%";
        let pass = "";
        for (let i = 0; i < 10; i++) {
            pass += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setForm((f) => ({ ...f, ownerPassword: pass }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        if (!form.name.trim() || !form.businessTypeId || !form.ownerEmail.trim() || !form.ownerName.trim()) {
            setError("Please fill in all required fields.");
            return;
        }

        try {
            setLoading(true);
            await platformService.createOrganization(form);
            toast.success(`Organization "${form.name}" created successfully.`);
            onDone();
        } catch (err) {
            setError(err?.response?.data?.message || err.message || "Failed to create organization");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-4 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-violet-600/20 flex items-center justify-center">
                            <Building2 className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Add New Organization</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Register a new client company workspace</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"><X className="w-4 h-4" /></button>
                </div>
                <form onSubmit={handleSubmit} className="p-4 space-y-4 max-h-[80vh] overflow-y-auto">
                    {error && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 text-xs">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Company / Business Name <span className="text-red-700 dark:text-red-300">*</span></label>
                            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Apex Cooling Solutions" required
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Industry Vertical <span className="text-red-700 dark:text-red-300">*</span></label>
                            <select value={form.businessTypeId} onChange={(e) => setForm({ ...form, businessTypeId: e.target.value })} required disabled={fetchingOptions}
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                            >
                                {businessTypes.map((bt) => (
                                    <option key={bt.id} value={bt.id}>{bt.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Subscription Plan</label>
                            <select value={form.planKey} onChange={(e) => setForm({ ...form, planKey: e.target.value })}
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="starter">Starter Plan</option>
                                <option value="professional">Professional Plan</option>
                                <option value="enterprise">Enterprise Plan</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Trial Days</label>
                            <input type="number" min={1} max={90} value={form.trialDays} onChange={(e) => setForm({ ...form, trialDays: parseInt(e.target.value, 10) || 14 })}
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Owner Mobile Phone <span className="text-red-700 dark:text-red-300">*</span></label>
                            <input type="tel" value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} placeholder="e.g. +91 9876543210" required
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div className="sm:col-span-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <h4 className="text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wider mb-3">Owner Account Credentials</h4>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Owner Full Name <span className="text-red-700 dark:text-red-300">*</span></label>
                            <input type="text" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} placeholder="e.g. Rajesh Kumar" required
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Owner Login Email <span className="text-red-700 dark:text-red-300">*</span></label>
                            <input type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} placeholder="e.g. rajesh@apexservices.com" required
                                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Initial Password <span className="text-red-700 dark:text-red-300">*</span></label>
                                <button type="button" onClick={generatePassword} className="text-[11px] text-violet-700 dark:text-violet-300 hover:text-violet-700 transition-colors">
                                    Generate Strong Password
                                </button>
                            </div>
                            <div className="relative">
                                <input type={showPassword ? "text" : "password"} value={form.ownerPassword} onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })} required
                                    className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500 pr-16"
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                                    {showPassword ? "Hide" : "Show"}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">Cancel</button>
                        <button type="submit" disabled={loading}
                            className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors"
                        >
                            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}Create Organization
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export const OrganizationList = () => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [page, setPage] = useState(1);
    const [dialog, setDialog] = useState(null);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await platformService.getOrganizations({
                search,
                status,
                page,
                limit: 15,
            });
            setData(res.data);
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load organizations");
        } finally {
            setLoading(false);
        }
    }, [search, status, page]);

    useEffect(() => {
        load();
    }, [load]);

    const handleReactivate = async (org) => {
        try {
            await platformService.reactivateOrganization(org.id, {
                reason: "Platform admin reactivation",
            });
            toast.success(`${org.name} has been reactivated.`);
            load();
        } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to reactivate");
        }
    };

    const pagination = data?.pagination;

    return (
        <div className="space-y-4 mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Building2 className="w-6 h-6 text-violet-700 dark:text-violet-300" />Organizations
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">{pagination?.total ?? "—"} total organizations registered</p>
                </div>
                <button onClick={() => setDialog({ type: "add" })}
                    className="flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-medium shadow-lg shadow-violet-900/30 transition-colors"
                >
                    <Plus className="w-4 h-4" />Add Organization
                </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-slate-400" />
                    <input type="text" value={search} placeholder="Search name, slug, email..."
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                    />
                </div>
                <select value={status}
                    onChange={(e) => {
                        setStatus(e.target.value);
                        setPage(1);
                    }}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                >
                    {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                </select>
                <button onClick={load} className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-gray-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm transition-colors">
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />{" "}Refresh
                </button>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {error ? (
                    <div className="text-center py-8"><p className="text-red-700 dark:text-red-300 font-medium">{error}</p></div>
                ) : loading ? (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                        {Array(10)
                            .fill(0)
                            .map((_, i) => (
                                <div key={i} className="flex items-center gap-4 px-4 py-4 animate-pulse">
                                    <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-lg" />
                                    <div className="flex-1 space-y-1.5">
                                        <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-40" />
                                        <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-24" />
                                    </div>
                                    <div className="w-16 h-5 bg-slate-100 dark:bg-slate-800 rounded-full" />
                                </div>
                            ))}
                    </div>
                ) : data?.organizations?.length === 0 ? (
                    <div className="text-center py-10">
                        <Building2 className="w-10 h-10 text-gray-700 dark:text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500 dark:text-slate-400 font-medium">No organizations found</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/30 dark:bg-slate-800/40">
                                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Organization</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden md:table-cell">Type</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Plan / Sub</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden lg:table-cell">Owner</th>
                                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden lg:table-cell">Created</th>
                                    <th className="px-4 py-3" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                {data.organizations.map((org) => (
                                    <tr key={org.id} className="hover:bg-slate-100/30 transition-colors group">
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-violet-600/20 flex items-center justify-center shrink-0">
                                                    <Building2 className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                                                </div>
                                                <div>
                                                    <p className="font-medium text-slate-900 dark:text-white text-sm">{org.name}</p>
                                                    <p className="text-xs text-gray-500 dark:text-slate-400">{org.slug}</p>
                                                </div>
                                                {org.isDemo && (
                                                    <span className="hidden sm:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 border border-violet-500/30 font-semibold">
                                                        DEMO
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 hidden md:table-cell">
                                            <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">{org.businessType}</span>
                                        </td>
                                        <td className="px-4 py-3.5"><OrgStatusBadge status={org.status} /></td>
                                        <td className="px-4 py-3.5">
                                            <div className="space-y-1">
                                                <SubStatusBadge status={org.subscriptionStatus} />
                                                <p className="text-[11px] text-gray-500 dark:text-slate-400">{org.planName}</p>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 hidden lg:table-cell">
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate [160px]">{org.ownerEmail || "—"}</p>
                                        </td>
                                        <td className="px-4 py-3.5 hidden lg:table-cell">
                                            <p className="text-xs text-gray-500 dark:text-slate-400">{new Date(org.createdAt).toLocaleDateString()}</p>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                                                <Link to={`/platform/organizations/${org.id}`}  title="View"
                                                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-violet-600/20 text-slate-500 dark:text-slate-400 hover:text-violet-400 transition-colors"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                </Link>
                                                {org.status === "ACTIVE" ? (
                                                    <>
                                                        <button className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-600/20 text-slate-500 dark:text-slate-400 hover:text-red-400 transition-colors" title="Suspend"
                                                            onClick={() =>
                                                                setDialog({ type: "suspend", org })
                                                            }
                                                        >
                                                            <PauseCircle className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button onClick={() => setDialog({ type: "trial", org })}  title="Extend Trial"
                                                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/20 text-slate-500 dark:text-slate-400 hover:text-blue-400 transition-colors"
                                                        >
                                                            <Clock className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                ) : org.status === "SUSPENDED" ? (
                                                    <button onClick={() => handleReactivate(org)} title="Reactivate"
                                                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600/20 text-slate-500 dark:text-slate-400 hover:text-emerald-400 transition-colors"
                                                    >
                                                        <PlayCircle className="w-3.5 h-3.5" />
                                                    </button>
                                                ) : null}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500 dark:text-slate-400"> Page {pagination.page} of {pagination.totalPages} ·{" "} {pagination.total} total</p>
                    <div className="flex gap-2">
                        <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={pagination.page <= 1}
                            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-gray-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() =>
                                setPage((p) => Math.min(pagination.totalPages, p + 1))
                            }
                            disabled={pagination.page >= pagination.totalPages}
                            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-gray-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}
            {dialog?.type === "add" && (
                <AddOrganizationModal
                    onClose={() => setDialog(null)}
                    onDone={() => {
                        setDialog(null);
                        load();
                    }}
                />
            )}
            {dialog?.type === "suspend" && (
                <SuspendDialog org={dialog.org} onClose={() => setDialog(null)}
                    onDone={() => {
                        setDialog(null);
                        load();
                    }}
                />
            )}
            {dialog?.type === "trial" && (
                <TrialDialog org={dialog.org} onClose={() => setDialog(null)}
                    onDone={() => {
                        setDialog(null);
                        load();
                    }}
                />
            )}
        </div>
    );
};

export default OrganizationList;