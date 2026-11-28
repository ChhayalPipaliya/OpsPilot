import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Package, ArrowLeft, PlusCircle, Sliders, RefreshCw, TrendingUp, TrendingDown, Clock, ShieldAlert, FileText, CheckCircle2, AlertTriangle, X} from "lucide-react";
import { partService } from "../../services/partService";
import { Button, Badge, Alert, Loader, Card } from "../../components/ui";

export const PartDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [part, setPart] = useState(null);
    const [movements, setMovements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [pagination, setPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 1 });
    const [restockModalOpen, setRestockModalOpen] = useState(false);
    const [restockQty, setRestockQty] = useState("");
    const [restockNotes, setRestockNotes] = useState("");
    const [restocking, setRestocking] = useState(false);
    const [adjustModalOpen, setAdjustModalOpen] = useState(false);
    const [adjustMode, setAdjustMode] = useState("NEW_BALANCE");
    const [adjustVal, setAdjustVal] = useState("");
    const [adjustReason, setAdjustReason] = useState("");
    const [adjusting, setAdjusting] = useState(false);

    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const [partRes, movRes] = await Promise.all([
                partService.getPartById(id),
                partService.getPartMovements(id, { page: pagination.page, limit: pagination.limit }),
            ]);

            setPart(partRes?.data || partRes);
            const movData = movRes?.data || movRes?.movements || [];
            setMovements(movData);

            if (movRes?.meta) {
                setPagination(prev => ({
                    ...prev,
                    total: movRes.meta.total || movData.length,
                    totalPages: movRes.meta.totalPages || 1,
                }));
            }
        } catch (err) {
            setError(err.message || "Failed to load part details.");
        } finally {
            setLoading(false);
        }
    }, [id, pagination.page, pagination.limit]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleRestockSubmit = async (e) => {
        e.preventDefault();
        const qty = parseFloat(restockQty);
        if (isNaN(qty) || qty <= 0) {
            setError("Restock quantity must be greater than zero.");
            return;
        }

        setRestocking(true);
        setError(null);
        try {
            await partService.restockPart(id, {
                quantity: qty,
                notes: restockNotes,
            });
            setSuccessMsg(`Successfully restocked +${qty} ${part?.unit || 'units'}.`);
            setRestockModalOpen(false);
            setRestockQty("");
            setRestockNotes("");
            loadData();
        } catch (err) {
            setError(err.message || "Failed to restock part.");
        } finally {
            setRestocking(false);
        }
    };

    const handleAdjustSubmit = async (e) => {
        e.preventDefault();
        if (!adjustReason || !adjustReason.trim()) {
            setError("Adjustment reason is mandatory.");
            return;
        }

        const val = parseFloat(adjustVal);
        if (isNaN(val)) {
            setError("Please enter a valid stock number.");
            return;
        }

        setAdjusting(true);
        setError(null);
        try {
            const payload = {
                reason: adjustReason.trim(),
            };

            if (adjustMode === "NEW_BALANCE") {
                if (val < 0) {
                    setError("Stock level cannot be negative.");
                    setAdjusting(false);
                    return;
                }
                payload.newStock = val;
            } else {
                payload.quantity = val;
            }

            await partService.adjustStock(id, payload);
            setSuccessMsg("Stock balance adjusted successfully.");
            setAdjustModalOpen(false);
            setAdjustVal("");
            setAdjustReason("");
            loadData();
        } catch (err) {
            setError(err.message || "Failed to adjust stock.");
        } finally {
            setAdjusting(false);
        }
    };

    if (loading && !part) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-900">
                <Loader size="lg" className="text-blue-500" />
            </div>
        );
    }

    if (!part && !loading) {
        return (
            <div className="p-5 text-center text-slate-500 dark:text-slate-400 space-y-4">
                <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Part Not Found</h2>
                <Button variant="outline" onClick={() => navigate("/inventory")}>Back to Inventory</Button>
            </div>
        );
    }

    const isLow = part.isLowStock || (part.currentStock <= part.lowStockThreshold);

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <button onClick={() => navigate("/inventory")}
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                                {part.partCode}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">•</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{part.category || "General"}</span>
                        </div>
                        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 font-heading">
                            {part.name}
                        </h1>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" className="text-xs flex items-center gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
                        onClick={() => {
                            setAdjustMode("NEW_BALANCE");
                            setAdjustVal(part.currentStock.toString());
                            setAdjustModalOpen(true);
                        }}
                    >
                        <Sliders className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                        <span>Adjust Stock</span>
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => setRestockModalOpen(true)} className="text-xs flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500">
                        <PlusCircle className="w-4 h-4" />
                        <span>Restock (+IN)</span>
                    </Button>
                </div>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMsg && (
                <Alert variant="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Alert>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className={`p-4 rounded-2xl border ${
                    isLow ? 'bg-rose-50 border-rose-200' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <span>Current Stock</span>
                        {isLow && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
                    </div>
                    <div className={`text-2xl font-bold font-mono mt-1 ${isLow ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {part.currentStock} <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">{part.unit}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {isLow ? `Low Stock (Threshold: ${part.lowStockThreshold})` : 'Optimal stock on hand'}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Selling Price</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-1">₹{part.sellingPrice.toFixed(2)}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Default price billed on jobs</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Purchase Cost</div>
                    <div className="text-2xl font-bold text-slate-700 dark:text-slate-200 font-mono mt-1">₹{part.purchasePrice.toFixed(2)}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Unit acquisition cost</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Value</div>
                    <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 font-mono mt-1">
                        ₹{(part.currentStock * part.purchasePrice).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Asset value in warehouse</div>
                </div>
            </div>
            {part.description && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-700 dark:text-slate-200">
                    <span className="font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Specifications:</span>
                    {part.description}
                </div>
            )}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm space-y-3">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Clock className="w-5 h-5 text-blue-500" />
                            <span>Stock Movement Ledger</span>
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Immutable audit trail of all IN, OUT (job usages), and ADJUST inventory events.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={loadData} className="text-xs border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                        <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
                        <thead className="bg-white/80 dark:bg-slate-900/80 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="px-5 py-3">Timestamp</th>
                                <th className="px-5 py-3">Type</th>
                                <th className="px-5 py-3">Quantity</th>
                                <th className="px-5 py-3">Reference</th>
                                <th className="px-5 py-3">Notes / Reason</th>
                                <th className="px-5 py-3">Logged By</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {movements.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-10 text-center text-slate-500 dark:text-slate-400">
                                        <Clock className="w-8 h-8 mx-auto mb-2 text-slate-700 dark:text-slate-200" />
                                        <span>No movements recorded yet for this part.</span>
                                    </td>
                                </tr>
                            ) : (
                                movements.map((mov) => {
                                    const isOut = mov.movementType === 'OUT';
                                    const isIn = mov.movementType === 'IN';
                                    return (
                                        <tr key={mov.id} className="hover:bg-slate-100/30 transition-colors">
                                            <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                {new Date(mov.createdAt).toLocaleString('en-IN', {
                                                    dateStyle: 'medium',
                                                    timeStyle: 'short',
                                                })}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                    isOut 
                                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        : isIn
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                }`}>
                                                    {isOut && <TrendingDown className="w-3 h-3 text-rose-700 dark:text-rose-300" />}
                                                    {isIn && <TrendingUp className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />}
                                                    {mov.movementType}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                                {isOut ? `-${mov.quantity}` : `+${mov.quantity}`} {part.unit}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                {mov.referenceType === 'JOB' && mov.jobId ? (
                                                    <Link to={`/jobs/${mov.jobId}`} className="text-blue-700 dark:text-blue-300 hover:text-blue-700 underline font-mono text-xs">
                                                        Job {mov.jobNumber || `#${mov.jobId.substring(0, 8)}`}
                                                    </Link>
                                                ) : (
                                                    <span className="font-semibold text-slate-700 dark:text-slate-200">{mov.referenceType}</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-slate-700 dark:text-slate-200 max-w-sm truncate">
                                                {mov.notes || "—"}
                                            </td>
                                            <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                {mov.createdByName || "System"}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                {pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
                        <span>Showing {movements.length} of {pagination.total} entries</span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={pagination.page <= 1}
                                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                                className="border-slate-200 dark:border-slate-800"
                            >
                                Previous
                            </Button>
                            <span className="font-mono text-slate-700 dark:text-slate-200 px-2">Page {pagination.page} / {pagination.totalPages}</span>
                            <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages}
                                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                                className="border-slate-200 dark:border-slate-800"
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </div>
            {restockModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-4 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <PlusCircle className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                                <span>Restock Inventory (+IN)</span>
                            </h3>
                            <button onClick={() => setRestockModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleRestockSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                    Units to Add ({part.unit}) *
                                </label>
                                <input type="number" min="0.01" step="0.01" required placeholder="e.g. 50" value={restockQty} onChange={(e) => setRestockQty(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-500"
                                />
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                                    Current stock: <strong className="text-slate-700 dark:text-slate-200">{part.currentStock} {part.unit}</strong> → New projected: <strong className="text-emerald-700 dark:text-emerald-300">{part.currentStock + (parseFloat(restockQty) || 0)} {part.unit}</strong>
                                </span>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                    Restock Reference / Supplier Notes
                                </label>
                                <textarea rows="2" placeholder="e.g. PO #1082, batch received from distributor" value={restockNotes} onChange={(e) => setRestockNotes(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 resize-none"
                                />
                            </div>
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                                <Button type="button" variant="outline" size="sm" onClick={() => setRestockModalOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" variant="primary" size="sm" loading={restocking} className="bg-emerald-600 hover:bg-emerald-500 border-none">
                                    Confirm Restock
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {adjustModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-4 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Sliders className="w-5 h-5 text-amber-800 dark:text-amber-300" />
                                <span>Adjust Stock Count (Audit)</span>
                            </h3>
                            <button onClick={() => setAdjustModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleAdjustSubmit} className="space-y-4">
                            <div className="flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs">
                                <button type="button" onClick={() => setAdjustMode("NEW_BALANCE")}
                                    className={`flex-1 py-1.5 rounded-lg font-semibold transition-all ${
                                        adjustMode === "NEW_BALANCE" ? 'bg-amber-500 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Set Physical Balance
                                </button>
                                <button type="button" onClick={() => setAdjustMode("DELTA")}
                                    className={`flex-1 py-1.5 rounded-lg font-semibold transition-all ${
                                        adjustMode === "DELTA" ? 'bg-amber-500 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Add / Deduct Delta
                                </button>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                    {adjustMode === "NEW_BALANCE" ? "Actual Verified Count on Shelf *" : "Adjustment Delta (+ or -) *"}
                                </label>
                                <input type="number" step="0.01" required placeholder={adjustMode === "NEW_BALANCE" ? "e.g. 48" : "e.g. -2 or +5"} value={adjustVal} onChange={(e) => setAdjustVal(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-amber-500"
                                />
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                                    Current recorded stock: <strong className="text-slate-700 dark:text-slate-200">{part.currentStock} {part.unit}</strong>
                                </span>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                    Adjustment Reason (Mandatory) *
                                </label>
                                <textarea rows="2" required value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)}
                                    placeholder="e.g. Quarterly physical inventory reconciliation, damaged units written off, shrinkage..."
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 resize-none"
                                />
                            </div>
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                                <Button type="button" variant="outline" size="sm" onClick={() => setAdjustModalOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" variant="primary" size="sm" loading={adjusting} className="bg-amber-600 hover:bg-amber-500 border-none">
                                    Save Adjustment
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PartDetail;