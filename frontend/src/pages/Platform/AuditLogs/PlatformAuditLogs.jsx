import React, { useState, useEffect } from "react";
import { ClipboardList, Filter, RefreshCw, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { platformService } from "../../../services/platformService";
import { Button, Alert } from "../../../components/ui";

export const PlatformAuditLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionFilter, setActionFilter] = useState("");
    const [page, setPage] = useState(1);
    const [limit] = useState(50);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedLog, setSelectedLog] = useState(null);

    const fetchLogs = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getAuditLogs({
                action: actionFilter,
                page,
                limit,
            });
            const resData = res.data || {};
            setLogs(resData.logs || []);
            setTotalCount(resData.total || 0);
            setTotalPages(resData.totalPages || 1);
        } catch (err) {
            setError(err.message || "Failed to load platform audit logs");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [actionFilter, page]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <ClipboardList className="w-6 h-6 text-violet-700 dark:text-violet-300" />Platform Audit Logs
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Immutable trace of all administrative interventions, tenant suspensions, and quota changes.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchLogs} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="flex items-center gap-3 bg-white/60 border border-slate-200 dark:border-slate-800 p-3 rounded-xl">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300" />Filter Action:
                </span>
                <select value={actionFilter} className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-500"
                    onChange={(e) => {
                        setActionFilter(e.target.value);
                        setPage(1);
                    }}
                >
                    <option value="">All Actions</option>
                    <option value="SUSPEND_ORGANIZATION">SUSPEND_ORGANIZATION</option>
                    <option value="REACTIVATE_ORGANIZATION">REACTIVATE_ORGANIZATION</option>
                    <option value="EXTEND_TRIAL">EXTEND_TRIAL</option>
                    <option value="CREATE_PLAN">CREATE_PLAN</option>
                    <option value="UPDATE_PLAN">UPDATE_PLAN</option>
                    <option value="DEACTIVATE_PLAN">DEACTIVATE_PLAN</option>
                    <option value="CREATE_ENTITLEMENT">CREATE_ENTITLEMENT</option>
                    <option value="UPDATE_ENTITLEMENT">UPDATE_ENTITLEMENT</option>
                    <option value="DELETE_ENTITLEMENT">DELETE_ENTITLEMENT</option>
                    <option value="UPDATE_BUSINESS_TYPE">UPDATE_BUSINESS_TYPE</option>
                    <option value="UPDATE_PLATFORM_SETTING">UPDATE_PLATFORM_SETTING</option>
                </select>
                {actionFilter && (
                    <button className="text-xs text-violet-700 dark:text-violet-300 hover:text-violet-700 ml-auto"
                        onClick={() => {
                            setActionFilter("");
                            setPage(1);
                        }}
                    >
                        Clear Filter
                    </button>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
                        <thead className="bg-slate-50/60 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 tracking-wider">
                            <tr>
                                <th className="px-4 py-4">Timestamp</th>
                                <th className="px-4 py-4">Admin</th>
                                <th className="px-4 py-4">Action</th>
                                <th className="px-4 py-4">Entity</th>
                                <th className="px-4 py-4">Organization</th>
                                <th className="px-4 py-4">Reason</th>
                                <th className="px-4 py-4 text-right">Details</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-8 text-gray-500 dark:text-slate-400">
                                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading platform audit logs...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr><td colSpan="7" className="text-center py-8 text-gray-500 dark:text-slate-400">No platform audit events logged yet.</td></tr>
                            ) : (
                                logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-100/40 dark:hover:bg-slate-800/50 transition-colors">
                                        <td className="px-4 py-4 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                            {new Date( log.createdAt || log.created_at ).toLocaleString()}
                                        </td>
                                        <td className="px-4 py-4 text-xs font-medium text-slate-900 dark:text-white">{log.adminEmail || log.admin_email || "System"}</td>
                                        <td className="px-4 py-4">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/70">
                                                {log.action}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                                            <span className="capitalize">{log.entityType || log.entity_type}</span> :{" "}
                                            {log.entityId ? `${log.entityId.slice(0, 8)}...` : "N/A"}
                                        </td>
                                        <td className="px-4 py-4 text-xs text-slate-700 dark:text-slate-200">
                                            {log.organizationName || log.organization_name || (
                                                <span className="text-gray-600 dark:text-slate-300">Platform</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">{log.reason || "—"}</td>
                                        <td className="px-4 py-4 text-right">
                                            <button onClick={() => setSelectedLog(log)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="View Payload">
                                                <Eye className="w-4 h-4" />
                                            </button>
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
            {selectedLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-4 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <ClipboardList className="w-5 h-5 text-violet-700 dark:text-violet-300" />
                                Audit Event Details
                            </h3>
                            <button onClick={() => setSelectedLog(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1">✕</button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Action:</span>
                                <span className="font-mono text-violet-700 dark:text-violet-300 font-semibold">{selectedLog.action}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Admin Email:</span>
                                <span className="text-slate-900 dark:text-white">{selectedLog.adminEmail || selectedLog.admin_email}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Organization:</span>
                                <span className="text-slate-900 dark:text-white">{selectedLog.organizationName || selectedLog.organization_name || "N/A"}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Reason:</span>
                                <span className="text-slate-900 dark:text-white">{selectedLog.reason || "None provided"}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 dark:text-slate-400 block mb-1">Metadata Payload:</span>
                                <pre className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto text-[11px] font-mono text-emerald-700 dark:text-emerald-300 max-h-48">
                                    {JSON.stringify(selectedLog.metadata || {}, null, 2)}
                                </pre>
                            </div>
                        </div>
                        <div className="flex justify-end pt-2">
                            <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>Close</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlatformAuditLogs;