import React, { useState, useEffect } from "react";
import { Shield, Plus, Trash2, Edit2, RefreshCw, ChevronLeft, ChevronRight, X, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { platformService } from "../../../services/platformService";
import { Button, Alert } from "../../../components/ui";

export const EntitlementManagement = () => {
    const [entitlements, setEntitlements] = useState([]);
    const [organizations, setOrganizations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [page, setPage] = useState(1);
    const [limit] = useState(50);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingEntitlement, setEditingEntitlement] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        organizationId: "",
        featureKey: "",
        overrideLimit: 10,
        isEnabled: true,
        expiresAt: "",
        reason: "",
    });

    const [deleteId, setDeleteId] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const fetchEntitlements = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getEntitlements({ page, limit });
            const resData = res.data || {};
            setEntitlements(resData.entitlements || []);
            setTotalCount(resData.total || 0);
            setTotalPages(resData.totalPages || 1);
        } catch (err) {
            setError(err.message || "Failed to fetch entitlements");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEntitlements();
        platformService
            .getOrganizations({ limit: 100 })
            .then((res) => {
                setOrganizations(res.data?.organizations || []);
            })
            .catch(() => { });
    }, [page]);

    const openCreateModal = () => {
        setEditingEntitlement(null);
        setFormData({
            organizationId: organizations[0]?.id || "",
            featureKey: "max_technicians",
            overrideLimit: 15,
            isEnabled: true,
            expiresAt: "",
            reason: "",
        });
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingEntitlement(item);
        setFormData({
            organizationId: item.organizationId,
            featureKey: item.featureKey,
            overrideLimit: item.overrideLimit !== null ? item.overrideLimit : "",
            isEnabled: item.isEnabled,
            expiresAt: item.expiresAt ? item.expiresAt.slice(0, 10) : "",
            reason: item.reason || "",
        });
        setModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            if (editingEntitlement) {
                await platformService.updateEntitlement(editingEntitlement.id, {
                    overrideLimit: formData.overrideLimit !== "" ? parseInt(formData.overrideLimit, 10) : null,
                    isEnabled: formData.isEnabled,
                    expiresAt: formData.expiresAt || null,
                    reason: formData.reason,
                });
                setSuccessMsg("Entitlement updated successfully.");
            } else {
                await platformService.createEntitlement({
                    ...formData,
                    overrideLimit: formData.overrideLimit !== "" ? parseInt(formData.overrideLimit, 10) : null,
                    expiresAt: formData.expiresAt || null,
                });
                setSuccessMsg("Entitlement override created successfully.");
            }
            setModalOpen(false);
            fetchEntitlements();
        } catch (err) {
            setError(err.message || "Failed to save entitlement");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        setDeleting(true);
        try {
            await platformService.deleteEntitlement(deleteId);
            setSuccessMsg("Entitlement override removed successfully.");
            setDeleteId(null);
            fetchEntitlements();
        } catch (err) {
            setError(err.message || "Failed to remove entitlement");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Shield className="w-6 h-6 text-violet-700 dark:text-violet-300" />Entitlement Overrides
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Grant manual feature flag bypasses and custom resource quotas to specific organizations.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={fetchEntitlements} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
                    <Button variant="primary" size="sm" onClick={openCreateModal} iconLeft={Plus} className="bg-violet-600 hover:bg-violet-500 border-none">Add Override</Button>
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
                                <th className="px-4 py-4">Organization</th>
                                <th className="px-4 py-4">Feature Key</th>
                                <th className="px-4 py-4">Override Limit</th>
                                <th className="px-4 py-4">Status</th>
                                <th className="px-4 py-4">Expires At</th>
                                <th className="px-4 py-4">Reason / Notes</th>
                                <th className="px-4 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-8 text-gray-500 dark:text-slate-400">
                                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading entitlements...
                                    </td>
                                </tr>
                            ) : entitlements.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-8 text-gray-500 dark:text-slate-400"> No custom entitlement overrides configured. Standard plan limits apply.</td>
                                </tr>
                            ) : (
                                entitlements.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-100/40 dark:hover:bg-slate-800/50 transition-colors">
                                        <td className="px-4 py-4">
                                            <Link to={`/platform/organizations/${item.organizationId}`} className="font-medium text-slate-900 dark:text-white hover:text-violet-700 transition-colors">
                                                {item.organizationName}
                                            </Link>
                                            <div className="text-xs text-gray-500 dark:text-slate-400 font-mono">{item.organizationSlug}</div>
                                        </td>
                                        <td className="px-4 py-4 font-mono text-xs text-violet-700 dark:text-violet-300">{item.featureKey}</td>
                                        <td className="px-4 py-4 font-medium text-slate-900 dark:text-white">
                                            {item.overrideLimit !== null &&
                                                item.overrideLimit !== undefined ? (
                                                <span>
                                                    {item.overrideLimit === -1 ? "Unlimited" : item.overrideLimit}
                                                </span>
                                            ) : (
                                                <span className="text-gray-500 dark:text-slate-400">N/A</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-4">
                                            <span
                                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${item.isEnabled
                                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                        : "bg-rose-50 text-rose-700 border border-rose-200"
                                                    }`}
                                            >
                                                {item.isEnabled ? "Enabled" : "Disabled"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                                            {item.expiresAt
                                                ? new Date(item.expiresAt).toLocaleDateString()
                                                : "Permanent"}
                                        </td>
                                        <td className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">{item.reason || "—"}</td>
                                        <td className="px-4 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => openEditModal(item)} title="Edit Override"
                                                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => setDeleteId(item.id)} title="Delete Override"
                                                    className="p-1.5 rounded-lg text-rose-700 dark:text-rose-300 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40">
                        <span className="text-xs text-gray-500 dark:text-slate-400">Showing page {page} of {totalPages} ({totalCount} total)</span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} iconLeft={ChevronLeft}>Previous</Button>
                            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)} iconRight={ChevronRight}>Next</Button>
                        </div>
                    </div>
                )}
            </div>
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-4 shadow-2xl space-y-5">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Shield className="w-5 h-5 text-violet-700 dark:text-violet-300" />
                                {editingEntitlement ? "Edit Entitlement Override" : "Create Entitlement Override"}
                            </h2>
                            <button onClick={() => setModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            {!editingEntitlement && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Organization</label>
                                    <select value={formData.organizationId}  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                organizationId: e.target.value,
                                            })
                                        }
                                        required
                                    >
                                        {organizations.map((org) => (
                                            <option key={org.id} value={org.id}>{org.name} ({org.slug})</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Feature Key</label>
                                <select value={formData.featureKey} disabled={!!editingEntitlement}
                                    onChange={(e) =>
                                        setFormData({ ...formData, featureKey: e.target.value })
                                    }
                                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 disabled:opacity-50"
                                >
                                    <option value="max_technicians">max_technicians</option>
                                    <option value="max_jobs_per_month">max_jobs_per_month</option>
                                    <option value="max_customers">max_customers</option>
                                    <option value="custom_branding">custom_branding</option>
                                    <option value="advanced_reports">advanced_reports</option>
                                    <option value="api_access">api_access</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Override Limit (-1 = unl)</label>
                                    <input type="number" value={formData.overrideLimit}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                overrideLimit: e.target.value,
                                            })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Expires At (Optional)</label>
                                    <input type="date" value={formData.expiresAt}
                                        onChange={(e) =>
                                            setFormData({ ...formData, expiresAt: e.target.value })
                                        }
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Reason for Override</label>
                                <textarea rows="2" value={formData.reason} placeholder="e.g. VIP pilot customer special dispensation" required
                                    onChange={(e) =>
                                        setFormData({ ...formData, reason: e.target.value })
                                    }
                                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 resize-none"
                                />
                            </div>
                            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                    <input type="checkbox" checked={formData.isEnabled} className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950"
                                        onChange={(e) =>
                                            setFormData({ ...formData, isEnabled: e.target.checked })
                                        }
                                    />
                                    Feature Enabled
                                </label>
                                <div className="flex items-center gap-2">
                                    <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                                    <Button type="submit" variant="primary" size="sm" loading={saving} className="bg-violet-600 hover:bg-violet-500 border-none">Save Override</Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {deleteId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-4 shadow-2xl space-y-4">
                        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex items-center justify-center text-rose-700 dark:text-rose-300 mx-auto">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Entitlement Override?</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Removing this override will immediately revert the organization to standard tier limits.</p>
                        </div>
                        <div className="flex items-center justify-end gap-3 pt-2">
                            <Button variant="outline" size="sm" onClick={() => setDeleteId(null)}>Cancel</Button>
                            <Button variant="danger" size="sm" onClick={handleDelete} loading={deleting}>Confirm Delete</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EntitlementManagement;