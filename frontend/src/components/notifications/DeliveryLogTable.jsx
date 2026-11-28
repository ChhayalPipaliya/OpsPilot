import React, { useState, useEffect } from "react";
import { Mail, MessageSquare, Smartphone, Bell, CheckCircle2, Clock, XCircle, AlertTriangle, RefreshCw, User } from "lucide-react";
import { Card, Button } from "../ui";
import notificationService from "../../services/notificationService";

export const DeliveryLogTable = ({ customerId = null }) => {
    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [channelFilter, setChannelFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [selectedDelivery, setSelectedDelivery] = useState(null);

    useEffect(() => {
        fetchDeliveries();
    }, [channelFilter, statusFilter, customerId]);

    const fetchDeliveries = async () => {
        try {
            setLoading(true);
            const params = { limit: 50 };
            if (channelFilter) params.channel = channelFilter;
            if (statusFilter) params.status = statusFilter;
            if (customerId) params.customerId = customerId;

            const res = await notificationService.getDeliveries(params);
            setDeliveries(res.data || []);
        } catch (err) {
            console.error("Failed to load delivery logs:", err);
        } finally {
            setLoading(false);
        }
    };

    const getChannelIcon = (ch) => {
        switch (ch?.toUpperCase()) {
            case "WHATSAPP":
                return <MessageSquare className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />;
            case "EMAIL":
                return <Mail className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />;
            case "SMS":
                return <Smartphone className="w-3.5 h-3.5 text-amber-800 dark:text-amber-300" />;
            case "IN_APP":
                return <Bell className="w-3.5 h-3.5 text-purple-700" />;
            default:
                return <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />;
        }
    };

    const getStatusBadge = (status, provider) => {
        const isMock = provider?.includes("mock") || provider === "pending_resolver";
        switch (status?.toUpperCase()) {
            case "DELIVERED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                        <CheckCircle2 className="w-3 h-3" />
                        Delivered{" "}
                        {isMock && (
                            <span className="text-[9px] text-amber-800 dark:text-amber-300 opacity-90">(Demo)</span>
                        )}
                    </span>
                );
            case "SENT":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                        <Clock className="w-3 h-3" />Sent
                    </span>
                );
            case "FAILED":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/70">
                        <XCircle className="w-3 h-3" />Failed
                    </span>
                );
            case "PROCESSING":
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 animate-pulse">
                        Processing
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                        Queued
                    </span>
                );
        }
    };

    return (
        <div className="space-y-4 text-left">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                        <option value="">All Channels</option>
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="EMAIL">Email</option>
                        <option value="SMS">SMS</option>
                        <option value="IN_APP">In-App</option>
                    </select>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                        <option value="">All Statuses</option>
                        <option value="DELIVERED">Delivered</option>
                        <option value="SENT">Sent</option>
                        <option value="QUEUED">Queued</option>
                        <option value="FAILED">Failed</option>
                    </select>
                </div>
                <Button variant="outline" size="sm" onClick={fetchDeliveries} className="text-xs self-end sm:self-auto flex items-center gap-1.5">
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-700" : ""}`}/>Refresh
                </Button>
            </div>
            <Card className="overflow-hidden border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950">
                                <th className="py-3 px-3.5 font-semibold">Event & Recipient</th>
                                <th className="py-3 px-3.5 font-semibold">Channel</th>
                                <th className="py-3 px-3.5 font-semibold">Provider & Msg ID</th>
                                <th className="py-3 px-3.5 font-semibold text-center">Status</th>
                                <th className="py-3 px-3.5 font-semibold text-center">Attempts</th>
                                <th className="py-3 px-3.5 font-semibold">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {deliveries.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                                        {loading ? "Fetching delivery logs..." : "No communication records found."}
                                    </td>
                                </tr>
                            ) : (
                                deliveries.map((del) => (
                                    <tr key={del.id} onClick={() => setSelectedDelivery(del)} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                                        <td className="py-3 px-3.5">
                                            <div className="font-semibold text-slate-900 dark:text-white">{del.event_key?.replace(/_/g, " ") || "SYSTEM EVENT"}</div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate [200px]">
                                                <User className="w-2.5 h-2.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                                <span>{del.customer_name || del.recipient}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-3.5">
                                            <div className="flex items-center gap-1.5">
                                                {getChannelIcon(del.channel)}
                                                <span className="font-medium text-slate-700 dark:text-slate-200">{del.channel}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-3.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                            <div className="text-slate-700 dark:text-slate-200 font-semibold">{del.provider || "mock_provider"}</div>
                                            <div className="text-slate-500 dark:text-slate-400 truncate [140px]">{del.provider_message_id || "N/A"}</div>
                                        </td>
                                        <td className="py-3 px-3.5 text-center">{getStatusBadge(del.status, del.provider)}</td>
                                        <td className="py-3 px-3.5 text-center font-mono text-slate-700 dark:text-slate-200 font-semibold">{del.attempt_count || 1}</td>
                                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 text-[11px]">
                                            {new Date(del.created_at).toLocaleDateString([], {
                                                month: "short",
                                                day: "numeric",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
            {selectedDelivery && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-4 space-y-4 shadow-2xl text-left">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                {getChannelIcon(selectedDelivery.channel)}
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Delivery Record Details</h3>
                            </div>
                            <button type="button" onClick={() => setSelectedDelivery(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition">✕</button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-mono">Event</span>
                                    <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">{selectedDelivery.event_key}</div>
                                </div>
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-mono">Status</span>
                                    <div className="mt-0.5">
                                        {getStatusBadge( selectedDelivery.status, selectedDelivery.provider )}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-mono">Recipient</span>
                                    <div className="font-mono text-slate-800 dark:text-slate-100 mt-0.5 truncate">{selectedDelivery.recipient}</div>
                                </div>
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-mono">Provider Msg ID</span>
                                    <div className="font-mono text-blue-700 dark:text-blue-300 mt-0.5 truncate">{selectedDelivery.provider_message_id || "N/A"}</div>
                                </div>
                            </div>
                            {selectedDelivery.failure_message && (
                                <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-xl space-y-1">
                                    <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300 font-semibold">
                                        <AlertTriangle className="w-3.5 h-3.5" />
                                        Failure Details ({selectedDelivery.failure_code || "ERROR"})
                                    </div>
                                    <div className="text-red-700 dark:text-red-300 font-mono text-[11px] leading-relaxed">{selectedDelivery.failure_message}</div>
                                </div>
                            )}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                                <div>Created:{" "}
                                    {new Date(selectedDelivery.created_at).toLocaleString()}
                                </div>
                                {selectedDelivery.delivered_at && (
                                    <div>Delivered:{" "}
                                        {new Date(selectedDelivery.delivered_at).toLocaleString()}
                                    </div>
                                )}
                                {selectedDelivery.failed_at && (
                                    <div>Failed at:{" "}
                                        {new Date(selectedDelivery.failed_at).toLocaleString()}
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                            <Button variant="secondary" size="sm" onClick={() => setSelectedDelivery(null)} className="text-xs">Close</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DeliveryLogTable;