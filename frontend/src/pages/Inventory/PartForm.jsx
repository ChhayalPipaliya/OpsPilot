import React, { useState, useEffect } from "react";
import { Package, X, Check, AlertCircle } from "lucide-react";
import { partService } from "../../services/partService";
import { Button, Alert } from "../../components/ui";

export const PartForm = ({ part, isOpen, onClose, onSuccess }) => {
    const isEdit = !!part;

    const [formData, setFormData] = useState({
        partCode: "",
        name: "",
        category: "",
        description: "",
        purchasePrice: 0,
        sellingPrice: 0,
        unit: "PCS",
        initialStock: 0,
        lowStockThreshold: 5,
        isActive: true,
    });

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (part) {
            setFormData({
                partCode: part.partCode || "",
                name: part.name || "",
                category: part.category || "",
                description: part.description || "",
                purchasePrice: part.purchasePrice || 0,
                sellingPrice: part.sellingPrice || 0,
                unit: part.unit || "PCS",
                initialStock: part.currentStock || 0,
                lowStockThreshold: part.lowStockThreshold || 5,
                isActive: part.isActive !== undefined ? part.isActive : true,
            });
        }
    }, [part]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            if (isEdit) {
                await partService.updatePart(part.id, {
                    name: formData.name,
                    category: formData.category,
                    description: formData.description,
                    purchasePrice: parseFloat(formData.purchasePrice) || 0,
                    sellingPrice: parseFloat(formData.sellingPrice) || 0,
                    unit: formData.unit,
                    lowStockThreshold: parseFloat(formData.lowStockThreshold) || 5,
                    isActive: formData.isActive,
                });
            } else {
                await partService.createPart({
                    partCode: formData.partCode,
                    name: formData.name,
                    category: formData.category,
                    description: formData.description,
                    purchasePrice: parseFloat(formData.purchasePrice) || 0,
                    sellingPrice: parseFloat(formData.sellingPrice) || 0,
                    unit: formData.unit,
                    initialStock: parseFloat(formData.initialStock) || 0,
                    lowStockThreshold: parseFloat(formData.lowStockThreshold) || 5,
                });
            }
            onSuccess();
        } catch (err) {
            setError(err.message || "Failed to save part.");
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl p-4 shadow-2xl space-y-5 my-8">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Package className="w-5 h-5 text-blue-500" />
                        <span>{isEdit ? `Edit Part: ${part.name}` : "Create New Catalog Part"}</span>
                    </h2>
                    <button onClick={onClose} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                {error && (
                    <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Part SKU / Code *</label>
                            <input type="text" disabled={isEdit} required placeholder="e.g. CAP-45UF-440V" value={formData.partCode} onChange={(e) => setFormData({ ...formData, partCode: e.target.value.toUpperCase() })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                            />
                            {!isEdit && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">Unique alphanumeric catalog identifier.</span>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Part Name *</label>
                            <input type="text" required placeholder="e.g. Dual Run Capacitor 45+5 uF" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Category</label>
                            <input type="text" placeholder="e.g. Electrical / Compressor" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Unit of Measure</label>
                            <select value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            >
                                <option value="PCS">Pieces (PCS)</option>
                                <option value="SET">Set / Kit</option>
                                <option value="MTR">Meters (MTR)</option>
                                <option value="KG">Kilograms (KG)</option>
                                <option value="LTR">Liters (LTR)</option>
                                <option value="BOX">Box</option>
                                <option value="ROLL">Roll</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Description / Technical Specifications</label>
                        <textarea rows="2" placeholder="Compatible equipment models, voltage specifications, manufacturer..." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 resize-none"
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Purchase Cost (₹)</label>
                            <input type="number" step="0.01" min="0" placeholder="0.00" value={formData.purchasePrice} onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Default Selling Price (₹)</label>
                            <input type="number" step="0.01" min="0" placeholder="0.00" value={formData.sellingPrice} onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!isEdit && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Initial Opening Stock</label>
                                <input type="number" min="0" step="0.01" placeholder="0" value={formData.initialStock} onChange={(e) => setFormData({ ...formData, initialStock: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">Low Stock Alert Threshold</label>
                            <input type="number" min="0" step="0.01" placeholder="5" value={formData.lowStockThreshold} onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                            />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Triggers admin alert when stock reaches this amount.</span>
                        </div>
                    </div>
                    {isEdit && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                                <input type="checkbox" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 bg-white focus:ring-blue-500"
                                />
                                <span>Active in catalog (uncheck to soft-archive)</span>
                            </label>
                        </div>
                    )}
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="sm" loading={saving} className="bg-blue-600 hover:bg-blue-500">
                            {isEdit ? "Update Part" : "Save to Catalog"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PartForm;