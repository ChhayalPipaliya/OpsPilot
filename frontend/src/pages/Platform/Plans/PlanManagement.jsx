import React, { useState, useEffect } from "react";
import { Tag, Plus, Edit2, AlertTriangle, Ban, RefreshCw, X, Shield } from "lucide-react";
import { platformService } from "../../../services/platformService";
import { Button, Modal, Alert } from "../../../components/ui";

export const PlanManagement = () => {
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [formData, setFormData] = useState({
        key: "",
        name: "",
        description: "",
        monthlyPrice: 0,
        yearlyPrice: 0,
        isPublic: true,
        sortOrder: 0,
        limits: {
            max_technicians: 5,
            max_jobs_per_month: 100,
            max_customers: 250,
            max_parts: 50,
            inventory_enabled: 0,
            expenses_enabled: 0,
            ratings_enabled: 1,
            custom_branding: 0,
            advanced_reports: 0,
            api_access: 0,
        },
    });

    const [saving, setSaving] = useState(false);
    const [deactivateId, setDeactivateId] = useState(null);
    const [deactivating, setDeactivating] = useState(false);

    const fetchPlans = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getPlans();
            setPlans(res.data || []);
        } catch (err) {
            setError(err.message || "Failed to load plans");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPlans();
    }, []);

    const openCreateModal = () => {
        setEditingPlan(null);
        setFormData({
            key: "",
            name: "",
            description: "",
            monthlyPrice: 0,
            yearlyPrice: 0,
            isPublic: true,
            sortOrder: plans.length + 1,
            limits: {
                max_technicians: 5,
                max_jobs_per_month: 100,
                max_customers: 250,
                max_parts: 50,
                inventory_enabled: 0,
                expenses_enabled: 0,
                ratings_enabled: 1,
                custom_branding: 0,
                advanced_reports: 0,
                api_access: 0,
            },
        });
        setModalOpen(true);
    };

    const openEditModal = (plan) => {
        setEditingPlan(plan);
        const limitsMap = Array.isArray(plan.limits)
            ? Object.fromEntries(
                plan.limits.map((l) => [
                    l.featureKey,
                    l.limitValue !== null ? l.limitValue : l.isEnabled ? 1 : 0,
                ]),
            )
            : plan.limits || {};

        setFormData({
            key: plan.key,
            name: plan.name,
            description: plan.description || "",
            monthlyPrice: plan.monthly_price || plan.monthlyPrice || 0,
            yearlyPrice: plan.yearly_price || plan.yearlyPrice || 0,
            isPublic: plan.is_public !== undefined ? plan.is_public : plan.isPublic,
            sortOrder: plan.sort_order || plan.sortOrder || 0,
            limits: {
                max_technicians: limitsMap.max_technicians ?? 3,
                max_jobs_per_month: limitsMap.max_jobs_per_month ?? 100,
                max_customers: limitsMap.max_customers ?? 500,
                max_parts: limitsMap.max_parts ?? 100,
                inventory_enabled: limitsMap.inventory_enabled === 1 || limitsMap.inventory_enabled === true ? 1 : 0,
                expenses_enabled: limitsMap.expenses_enabled === 1 || limitsMap.expenses_enabled === true ? 1 : 0,
                ratings_enabled: limitsMap.ratings_enabled === 1 || limitsMap.ratings_enabled === true ? 1 : 0,
                live_tracking: limitsMap.live_tracking === 1 || limitsMap.live_tracking === true ? 1 : 0,
                otp_verification: limitsMap.otp_verification === 1 || limitsMap.otp_verification === true ? 1 : 0,
                dynamic_fields: limitsMap.dynamic_fields === 1 || limitsMap.dynamic_fields === true ? 1 : 0,
                automated_reminders: limitsMap.automated_reminders === 1 || limitsMap.automated_reminders === true ? 1 : 0,
                automation: limitsMap.automation === 1 || limitsMap.automation === true ? 1 : 0,
                multi_branch: limitsMap.multi_branch === 1 || limitsMap.multi_branch === true ? 1 : 0,
                advanced_reports: limitsMap.advanced_reports === 1 || limitsMap.advanced_reports === true ? 1 : 0,
                api_access: limitsMap.api_access === 1 || limitsMap.api_access === true ? 1 : 0,
            },
        });
        setModalOpen(true);
    };

    const handleLimitChange = (key, val) => {
        setFormData((prev) => ({
            ...prev,
            limits: {
                ...prev.limits,
                [key]: typeof val === "boolean" ? (val ? 1 : 0) : parseInt(val, 10) || 0,
            },
        }));
    };

    const handleSavePlan = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingPlan) {
                await platformService.updatePlan(editingPlan.id, formData);
                setSuccessMsg(`Plan "${formData.name}" updated successfully.`);
            } else {
                await platformService.createPlan(formData);
                setSuccessMsg(`Plan "${formData.name}" created successfully.`);
            }
            setModalOpen(false);
            fetchPlans();
        } catch (err) {
            setError(err.message || "Failed to save plan");
        } finally {
            setSaving(false);
        }
    };

    const handleDeactivate = async () => {
        if (!deactivateId) return;
        setDeactivating(true);
        setError(null);
        try {
            await platformService.deactivatePlan(deactivateId);
            setSuccessMsg("Plan deactivated successfully.");
            setDeactivateId(null);
            fetchPlans();
        } catch (err) {
            setError(err.message || "Failed to deactivate plan");
        } finally {
            setDeactivating(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Tag className="w-6 h-6 text-violet-700 dark:text-violet-300" />Plan Management
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Configure subscription tiers, feature entitlements, pricing, and resource quotas.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={fetchPlans} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
                    <Button variant="primary" size="sm" onClick={openCreateModal} iconLeft={Plus} className="bg-violet-600 hover:bg-violet-500 border-none">Create Plan</Button>
                </div>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMsg && (
                <Alert variant="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Alert>
            )}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
                        <thead className="bg-slate-50/60 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 tracking-wider">
                            <tr>
                                <th className="px-4 py-4">Plan Name & Key</th>
                                <th className="px-4 py-4">Pricing (INR)</th>
                                <th className="px-4 py-4">Active Subscriptions</th>
                                <th className="px-4 py-4">Key Limits</th>
                                <th className="px-4 py-4">Status</th>
                                <th className="px-4 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-8 text-gray-500 dark:text-slate-400">
                                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading subscription plans...
                                    </td>
                                </tr>
                            ) : plans.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-8 text-gray-500 dark:text-slate-400">No plans found. Create your first subscription plan.</td>
                                </tr>
                            ) : (
                                plans.map((plan) => {
                                    const isActive = plan.is_active !== undefined ? plan.is_active : plan.isActive;
                                    const isPublic = plan.is_public !== undefined ? plan.is_public : plan.isPublic;
                                    const limits = Array.isArray(plan.limits)
                                        ? Object.fromEntries(
                                            plan.limits.map((l) => [ l.featureKey, l.limitValue !== null ? l.limitValue : l.isEnabled ? 1 : 0 ]),
                                        )
                                        : plan.limits || {};
                                    return (
                                        <tr key={plan.id} className="hover:bg-slate-100/40 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="px-4 py-4">
                                                <div className="font-medium text-slate-900 dark:text-white">{plan.name}</div>
                                                <div className="text-xs text-gray-500 dark:text-slate-400 font-mono mt-0.5">{plan.key}</div>
                                                {plan.description && (
                                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs truncate">{plan.description}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="text-slate-900 dark:text-white font-medium">₹{" "}
                                                    {Number(plan.monthly_price || plan.monthlyPrice || 0).toLocaleString()}{" "}/mo
                                                </div>
                                                <div className="text-xs text-slate-500 dark:text-slate-400">₹{" "}
                                                    {Number(plan.yearly_price || plan.yearlyPrice || 0,).toLocaleString()}{" "}/yr
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/70">
                                                    {plan.activeSubscriptions || plan.active_subscriptions || 0}{" "}active
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="text-xs space-y-1 text-slate-500 dark:text-slate-400">
                                                    <div>Techs:{" "}
                                                        <span className="text-slate-800 dark:text-slate-100 font-medium">{limits.max_technicians ?? "N/A"}</span>
                                                    </div>
                                                    <div>Jobs/mo:{" "}
                                                        <span className="text-slate-800 dark:text-slate-100 font-medium">{limits.max_jobs_per_month ?? "N/A"}</span>
                                                    </div>
                                                    <div>Customers:{" "}
                                                        <span className="text-slate-800 dark:text-slate-100 font-medium">{limits.max_customers ?? "N/A"}</span>
                                                    </div>
                                                    <div>Catalog Parts:{" "}
                                                        <span className="text-slate-800 dark:text-slate-100 font-medium">{limits.max_parts ?? "N/A"}</span>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap gap-1 mt-2">
                                                    {limits.inventory_enabled === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">Inventory</span>
                                                    )}
                                                    {limits.expenses_enabled === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/70">Expenses</span>
                                                    )}
                                                    {limits.ratings_enabled === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">Ratings</span>
                                                    )}
                                                    {limits.live_tracking === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">GPS Live</span>
                                                    )}
                                                    {limits.otp_verification === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">OTP</span>
                                                    )}
                                                    {limits.dynamic_fields === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200">Custom Fields</span>
                                                    )}
                                                    {limits.automation === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">Automations</span>
                                                    )}
                                                    {limits.multi_branch === 1 && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">Multi-Branch</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex flex-col gap-1">
                                                    <span
                                                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium w-fit ${isActive
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : "bg-rose-50 text-rose-700 border border-rose-200"
                                                        }`}
                                                    >
                                                        {isActive ? "Active" : "Deactivated"}
                                                    </span>
                                                    <span className="text-[11px] text-gray-500 dark:text-slate-400">{isPublic ? "Public" : "Private"}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button onClick={() => openEditModal(plan)} title="Edit Plan" className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    {isActive && (
                                                        <button onClick={() => setDeactivateId(plan.id)} title="Deactivate Plan" className="p-1.5 rounded-lg text-rose-700 dark:text-rose-300 hover:text-rose-700 hover:bg-rose-50 transition-colors">
                                                            <Ban className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl p-4 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Shield className="w-5 h-5 text-violet-700 dark:text-violet-300" />
                                {editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create New Subscription Plan"}
                            </h2>
                            <button onClick={() => setModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleSavePlan} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Plan Key</label>
                                    <input type="text" disabled={!!editingPlan} value={formData.key} placeholder="e.g. enterprise_plus" required
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                key: e.target.value.toLowerCase().replace(/\s+/g, "_"),
                                            })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 disabled:opacity-50 font-mono"
                                    />
                                    <span className="text-[11px] text-gray-500 dark:text-slate-400">Immutable identifier once created.</span>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Display Name</label>
                                    <input type="text" value={formData.name} placeholder="e.g. Enterprise Plus" required
                                        onChange={(e) =>
                                            setFormData({ ...formData, name: e.target.value })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Description</label>
                                <textarea rows="2" value={formData.description} placeholder="Target audience and tier capabilities..."
                                    onChange={(e) =>
                                        setFormData({ ...formData, description: e.target.value })
                                    }
                                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 resize-none"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Monthly Price (INR)</label>
                                    <input type="number" min="0" value={formData.monthlyPrice}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                monthlyPrice: parseFloat(e.target.value) || 0,
                                            })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Yearly Price (INR)</label>
                                    <input type="number" min="0" value={formData.yearlyPrice}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                yearlyPrice: parseFloat(e.target.value) || 0,
                                            })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Sort Order</label>
                                    <input type="number" value={formData.sortOrder}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                sortOrder: parseInt(e.target.value, 10) || 0,
                                            })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                            </div>
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5">
                                    <Tag className="w-4 h-4 text-violet-700 dark:text-violet-300" />Plan Limits & Quotas
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Max Technicians (-1 = unl)</label>
                                        <input type="number" value={formData.limits.max_technicians}
                                            onChange={(e) =>
                                                handleLimitChange("max_technicians", e.target.value)
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Max Monthly Jobs (-1 = unl)</label>
                                        <input type="number" value={formData.limits.max_jobs_per_month}
                                            onChange={(e) =>
                                                handleLimitChange("max_jobs_per_month", e.target.value)
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Max Customers (-1 = unl)</label>
                                        <input type="number" value={formData.limits.max_customers}
                                            onChange={(e) =>
                                                handleLimitChange("max_customers", e.target.value)
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Max Parts Master (-1 = unl)</label>
                                        <input type="number" value={formData.limits.max_parts ?? 50}
                                            onChange={(e) =>
                                                handleLimitChange("max_parts", e.target.value)
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.inventory_enabled === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange("inventory_enabled", e.target.checked ? 1 : 0)
                                            }
                                        />
                                        Inventory Master
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.expenses_enabled === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange("expenses_enabled", e.target.checked ? 1 : 0)
                                            }
                                        />
                                        Expense Management
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.ratings_enabled === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange("ratings_enabled", e.target.checked ? 1 : 0)
                                            }
                                        />
                                        Ratings & Reviews
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.live_tracking === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "live_tracking",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />
                                        Live GPS Tracking
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.otp_verification === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "otp_verification",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Customer OTP Signoff
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.dynamic_fields === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "dynamic_fields",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Dynamic Tech Fields
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.automated_reminders === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "automated_reminders",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Automated Reminders
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.automation === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "automation",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Automation Rules
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.multi_branch === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "multi_branch",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Multi-Branch
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.advanced_reports === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "advanced_reports",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />Advanced Reports
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                        <input type="checkbox" checked={formData.limits.api_access === 1} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                            onChange={(e) =>
                                                handleLimitChange(
                                                    "api_access",
                                                    e.target.checked ? 1 : 0,
                                                )
                                            }
                                        />API Access
                                    </label>
                                </div>
                            </div>
                            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                    <input type="checkbox" checked={formData.isPublic} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                        onChange={(e) =>
                                            setFormData({ ...formData, isPublic: e.target.checked })
                                        }
                                    />Visible in Public Pricing Table
                                </label>
                                <div className="flex items-center gap-3">
                                    <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                                    <Button type="submit" variant="primary" size="sm" loading={saving} className="bg-violet-600 hover:bg-violet-500 border-none">{editingPlan ? "Save Changes" : "Create Plan"}</Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {deactivateId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-4 shadow-2xl space-y-4">
                        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex items-center justify-center text-rose-700 dark:text-rose-300 mx-auto"><AlertTriangle className="w-6 h-6" /></div>
                        <div className="text-center">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Deactivate Subscription Plan?</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Deactivating this plan will prevent new organizations from selecting it. Existing active subscriptions must be migrated or cancelled first.</p>
                        </div>
                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button variant="outline" size="sm" onClick={() => setDeactivateId(null)}>Cancel</Button>
                            <Button variant="danger" size="sm" onClick={handleDeactivate} loading={deactivating}>Confirm Deactivation</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlanManagement;