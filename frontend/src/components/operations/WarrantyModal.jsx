import React, { useState } from "react";
import { ShieldCheck, Check, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "../ui";
import warrantyService from "../../services/warrantyService";

export const WarrantyModal = ({ isOpen, onClose, asset, onSaved }) => {
    const [formData, setFormData] = useState({
        warrantyType: "STANDARD",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[0],
        terms: "1-Year comprehensive parts and labor warranty",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.startDate || !formData.endDate) {
            setError("Start date and end date are required.");
            return;
        }

        try {
            setLoading(true);
            setError(null);
            await warrantyService.createWarranty({
                assetId: asset?.id,
                warrantyType: formData.warrantyType,
                startDate: formData.startDate,
                endDate: formData.endDate,
                terms: formData.terms,
            });
            onSaved?.();
            onClose();
        } catch (err) {
            setError(err.message || "Failed to register warranty.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl text-left">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center"><ShieldCheck className="w-4 h-4" /></div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Register Equipment Warranty</h3>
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
                    <div className="space-y-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-200">Warranty Coverage Type</label>
                        <select value={formData.warrantyType}
                            onChange={(e) =>
                                setFormData({ ...formData, warrantyType: e.target.value })
                            }
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        >
                            <option value="STANDARD">Standard Comprehensive</option>
                            <option value="EXTENDED">Extended Protection Plan</option>
                            <option value="MANUFACTURER">Original Manufacturer Warranty</option>
                            <option value="PARTS_ONLY">Parts Only</option>
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">Coverage Start</label>
                            <input type="date" value={formData.startDate} required
                                onChange={(e) =>
                                    setFormData({ ...formData, startDate: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">Coverage Expiry</label>
                            <input type="date" value={formData.endDate} required
                                onChange={(e) =>
                                    setFormData({ ...formData, endDate: e.target.value })
                                }
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-200">Terms & SLA Notes</label>
                        <textarea rows={3} value={formData.terms} placeholder="Coverage inclusions, exclusions, and response times..."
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
                            Save Warranty
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default WarrantyModal;