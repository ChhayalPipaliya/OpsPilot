import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Package, Plus, Search, Filter, AlertTriangle, ArrowUpDown, RefreshCw, Layers, TrendingDown, ArrowRight, Eye, Edit2, CheckCircle, BarChart2, ShieldAlert} from "lucide-react";
import { partService } from "../../services/partService";
import { Button, Badge, Alert, Loader } from "../../components/ui";
import { PartForm } from "./PartForm";

export const PartsList = () => {
    const navigate = useNavigate();
    const [parts, setParts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [activeFilter, setActiveFilter] = useState("true");
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
    const [lowStockCount, setLowStockCount] = useState(0);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [selectedPart, setSelectedPart] = useState(null);

    const loadParts = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await partService.listParts({
                search,
                category,
                isActive: activeFilter === "all" ? "" : activeFilter,
                page: pagination.page,
                limit: pagination.limit,
            });

            const items = res?.data || res?.items || [];
            setParts(items);

            if (res?.meta) {
                setPagination(prev => ({
                    ...prev,
                    total: res.meta.total || items.length,
                    totalPages: res.meta.totalPages || 1,
                }));
            }

            const cats = Array.from(new Set(items.map(p => p.category).filter(Boolean)));
            if (cats.length > 0) {
                setCategories(prev => Array.from(new Set([...prev, ...cats])));
            }

            const lowRes = await partService.getLowStockParts();
            const lowItems = lowRes?.data || lowRes || [];
            setLowStockCount(Array.isArray(lowItems) ? lowItems.length : 0);
        } catch (err) {
            setError(err.message || "Failed to load inventory parts.");
        } finally {
            setLoading(false);
        }
    }, [search, category, activeFilter, pagination.page, pagination.limit]);

    useEffect(() => {
        loadParts();
    }, [loadParts]);

    const handleCreatePart = () => {
        setSelectedPart(null);
        setIsFormOpen(true);
    };

    const handleEditPart = (part, e) => {
        e.stopPropagation();
        setSelectedPart(part);
        setIsFormOpen(true);
    };

    const handleFormSuccess = () => {
        setIsFormOpen(false);
        setSelectedPart(null);
        loadParts();
    };

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 font-heading">
                        <Package className="w-7 h-7 text-blue-500" />
                        <span>Inventory & Parts Master</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Manage spare parts catalog, stock levels, atomic job deductions, and restocking ledger.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/inventory/consumption")} className="text-xs flex items-center gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <BarChart2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <span>Consumption Report</span>
                    </Button>
                    <Button variant="primary" size="sm" onClick={handleCreatePart} className="text-xs flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500">
                        <Plus className="w-4 h-4" />
                        <span>Add New Part</span>
                    </Button>
                </div>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catalog Items</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{pagination.total}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Active catalog SKUs</div>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                        <Layers className="w-6 h-6" />
                    </div>
                </div>
                <div className={`border rounded-2xl p-4 flex items-center justify-between transition-colors ${
                    lowStockCount > 0  ? 'bg-rose-50 border-rose-200'  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}>
                    <div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span>Low Stock Alerts</span>
                            {lowStockCount > 0 && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
                        </div>
                        <div className={`text-2xl font-bold mt-1 ${lowStockCount > 0 ? 'text-rose-700' : 'text-slate-900 dark:text-white'}`}>
                            {lowStockCount}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Items at or below threshold</div>
                    </div>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        lowStockCount > 0  ? 'bg-rose-500/20 border border-rose-500/40 text-rose-400'  : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    }`}>
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Stock Valuation</div>
                        <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                            ₹{parts.reduce((sum, p) => sum + (p.currentStock * p.purchasePrice), 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Estimated on-hand inventory</div>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <CheckCircle className="w-6 h-6" />
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="relative flex-1 w-full">
                        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input type="text" placeholder="Search by part name, SKU code, or description..." value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPagination(prev => ({ ...prev, page: 1 }));
                            }}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <select
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                setPagination(prev => ({ ...prev, page: 1 }));
                            }}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                        >
                            <option value="">All Categories</option>
                            {categories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                        <select
                            value={activeFilter}
                            onChange={(e) => {
                                setActiveFilter(e.target.value);
                                setPagination(prev => ({ ...prev, page: 1 }));
                            }}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                        >
                            <option value="true">Active Parts</option>
                            <option value="false">Archived Parts</option>
                            <option value="all">All Status</option>
                        </select>
                        <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={loadParts} 
                            loading={loading}
                            className="border-slate-200 dark:border-slate-800 px-3 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        >
                            <RefreshCw className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
                        <thead className="bg-white/80 dark:bg-slate-900/80 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="px-5 py-3.5">Part / SKU</th>
                                <th className="px-5 py-3.5">Category</th>
                                <th className="px-5 py-3.5">Pricing (Cost / Sell)</th>
                                <th className="px-5 py-3.5">Stock Level</th>
                                <th className="px-5 py-3.5">Threshold</th>
                                <th className="px-5 py-3.5">Status</th>
                                <th className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {loading && parts.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-8 text-center text-slate-500 dark:text-slate-400">
                                        <Loader size="md" className="mx-auto mb-2 text-blue-500" />
                                        <span>Loading inventory catalog...</span>
                                    </td>
                                </tr>
                            ) : parts.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-8 text-center text-slate-500 dark:text-slate-400">
                                        <Package className="w-10 h-10 mx-auto mb-2 text-slate-700 dark:text-slate-200" />
                                        <p className="font-semibold text-slate-500 dark:text-slate-400">No parts found</p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Create your first catalog item or adjust your search filters.</p>
                                    </td>
                                </tr>
                            ) : (
                                parts.map((part) => {
                                    const isLow = part.isLowStock || (part.currentStock <= part.lowStockThreshold);
                                    return (
                                        <tr 
                                            key={part.id} 
                                            onClick={() => navigate(`/inventory/${part.id}`)}
                                            className="hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors group"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="font-bold text-slate-900 dark:text-white group-hover:text-blue-700 transition-colors">
                                                    {part.name}
                                                </div>
                                                <div className="font-mono text-[11px] text-blue-700 dark:text-blue-300 mt-0.5">
                                                    {part.partCode}
                                                </div>
                                                {part.description && (
                                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                                                        {part.description}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-5 py-4">
                                                <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                                    {part.category || "General"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="font-medium text-slate-800 dark:text-slate-100">
                                                    ₹{part.sellingPrice.toFixed(2)} <span className="text-[10px] text-slate-500 dark:text-slate-400">sell</span>
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                    ₹{part.purchasePrice.toFixed(2)} <span className="text-[10px] text-slate-500 dark:text-slate-400">cost</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4">
                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold font-mono ${
                                                    isLow
                                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                }`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-rose-400 animate-pulse' : 'bg-emerald-400'}`} />
                                                    {part.currentStock} {part.unit}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-slate-500 dark:text-slate-400 font-mono">
                                                {part.lowStockThreshold} {part.unit}
                                            </td>
                                            <td className="px-5 py-4">
                                                <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                                                    part.isActive
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                                                }`}>
                                                    {part.isActive ? 'Active' : 'Archived'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={(e) => handleEditPart(part, e)}
                                                        title="Edit Part"
                                                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => navigate(`/inventory/${part.id}`)}
                                                        title="View History & Stock Movements"
                                                        className="p-1.5 rounded-lg text-blue-700 dark:text-blue-300 hover:text-slate-900 dark:hover:text-white hover:bg-blue-600/30 transition-colors"
                                                    >
                                                        <ArrowRight className="w-4 h-4" />
                                                    </button>
                                                </div>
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
                        <span>Showing {parts.length} of {pagination.total} parts</span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))} className="border-slate-200 dark:border-slate-800">
                                Previous
                            </Button>
                            <span className="font-mono text-slate-700 dark:text-slate-200 px-2">Page {pagination.page} / {pagination.totalPages}</span>
                            <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))} className="border-slate-200 dark:border-slate-800">
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </div>
            {isFormOpen && (
                <PartForm part={selectedPart} isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} onSuccess={handleFormSuccess}/>
            )}
        </div>
    );
};

export default PartsList;