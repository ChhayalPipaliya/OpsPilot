import React, { useState } from "react";
import { FileCheck2, Check, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "../ui";
import amcService from "../../services/amcService";

export const AmcModal = ({ isOpen, onClose, asset, customerId, onSaved }) => {
    const [formData, setFormData] = useState({
        contractNumber: `AMC-${Date.now().toString().slice(-6)}`,
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[0],
        visitsIncluded: 4,
        amount: 3500.0,
        terms: "Includes 4 quarterly preventative maintenance services & emergency breakdown response",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.startDate || !formData.endDate || !formData.contractNumber) {
            setError("Contract number, start date, and end date are required.");
            return;
        }

        try {
            setLoading(true);
            setError(null);
            await amcService.createAmc({
                customerId: customerId || asset?.customer_id,
                assetId: asset?.id,
                contractNumber: formData.contractNumber,
                startDate: formData.startDate,
                endDate: formData.endDate,
                visitsIncluded: parseInt(formData.visitsIncluded, 10) || 4,
                amount: parseFloat(formData.amount) || 0.0,
                terms: formData.terms,
            });
            onSaved?.();
            onClose();
        } catch (err) {
            setError(err.message || "Failed to create AMC contract.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl text-left">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center"><FileCheck2 className="w-4 h-4" /></div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create AMC Contract</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate [240px]">{asset?.name}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">✕</button>
                </div>
                {error && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-300 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">Contract Number</label>
                            <input type="text" value={formData.contractNumber} required
                                onChange={(e) =>
                                    setFormData({ ...formData, contractNumber: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">Included Visits</label>
                            <input type="number" min="1" max="24" value={formData.visitsIncluded} required
                                onChange={(e) =>
                                    setFormData({ ...formData, visitsIncluded: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">Start Date</label>
                            <input type="date" value={formData.startDate} required
                                onChange={(e) =>
                                    setFormData({ ...formData, startDate: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">End Date</label>
                            <input type="date" value={formData.endDate} required
                                onChange={(e) =>
                                    setFormData({ ...formData, endDate: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-200">Contract Value (₹ INR)</label>
                        <input type="number" step="0.01" value={formData.amount}
                            onChange={(e) =>
                                setFormData({ ...formData, amount: e.target.value })
                            }
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-200">Contract Terms</label>
                        <textarea rows={3} value={formData.terms} placeholder="Maintenance schedules, terms, and SLAs..."
                            onChange={(e) =>
                                setFormData({ ...formData, terms: e.target.value })
                            }
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                        />
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <Button variant="ghost" size="sm" type="button" onClick={onClose} className="text-xs">Cancel</Button>
                        <Button variant="primary" size="sm" type="submit" disabled={loading} className="text-xs">
                            {loading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                                <Check className="w-3.5 h-3.5 mr-1" />
                            )}
                            Create AMC
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AmcModal;