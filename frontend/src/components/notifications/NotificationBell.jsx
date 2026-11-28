import React, { useState, useEffect, useRef } from "react";
import { Bell, Check, CheckCheck, AlertCircle, Info, CheckCircle2, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import notificationService from "../../services/notificationService";

export const NotificationBell = () => {
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const popoverRef = useRef(null);
    const navigate = useNavigate();

    const fetchNotifications = async () => {
        try {
            setLoading(true);
            const res = await notificationService.getInAppNotifications({
                limit: 15,
            });
            setNotifications(res.data || []);
            setUnreadCount(res.unreadCount || 0);
        } catch (err) {
            console.warn("Failed to load notifications:", err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        if (open) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [open]);

    const handleMarkAsRead = async (id, e) => {
        e?.stopPropagation();
        try {
            await notificationService.markAsRead(id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
            );
            setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch (err) {
            console.error(err);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationService.markAllAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error(err);
        }
    };

    const handleItemClick = (n) => {
        if (!n.is_read) {
            handleMarkAsRead(n.id);
        }
        setOpen(false);
        if (n.entity_type === "JOB" && n.entity_id) {
            navigate(`/jobs/${n.entity_id}`);
        } else if (n.entity_type === "INVOICE" && n.entity_id) {
            navigate(`/invoices/${n.entity_id}`);
        } else if (n.entity_type === "CUSTOMER" && n.entity_id) {
            navigate(`/customers/${n.entity_id}`);
        }
    };

    const getTypeIcon = (type) => {
        switch (type?.toUpperCase()) {
            case "ALERT":
            case "WARNING":
                return <AlertCircle className="w-4 h-4 text-amber-800 dark:text-amber-300 shrink-0" />;
            case "SUCCESS":
                return <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />;
            default:
                return <Info className="w-4 h-4 text-blue-700 dark:text-blue-300 shrink-0" />;
        }
    };

    return (
        <div className="relative" ref={popoverRef}>
            <button type="button" className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer" aria-label="View notifications"
                onClick={() => {
                    setOpen(!open);
                    if (!open) fetchNotifications();
                }}
            >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-600 text-[10px] font-bold text-white rounded-full flex items-center justify-center animate-pulse shadow-sm">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </button>
            {open && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-left animate-in fade-in zoom-in-95 duration-150">
                    <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white tracking-wide">Notifications</span>
                            {unreadCount > 0 && (
                                <span className="text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800/70">
                                    {unreadCount} new
                                </span>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <button type="button" onClick={handleMarkAllRead} className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-blue-700 flex items-center gap-1 transition cursor-pointer">
                                <CheckCheck className="w-3.5 h-3.5" />Mark all read
                            </button>
                        )}
                    </div>
                    <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                        {notifications.length === 0 ? (
                            <div className="py-8 text-center px-4">
                                <Bell className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">No notifications yet</p>
                                <p className="text-[10px] text-slate-400 mt-0.5">Important operational events will appear here.</p>
                            </div>
                        ) : (
                            notifications.map((n) => (
                                <div key={n.id} onClick={() => handleItemClick(n)}
                                    className={`p-3.5 hover:bg-slate-50 transition cursor-pointer flex gap-3 ${!n.is_read ? "bg-blue-50/60" : "bg-transparent"}`}
                                >
                                    <div className="mt-0.5">{getTypeIcon(n.type)}</div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-1">
                                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{n.title}</h4>
                                            {!n.is_read && (
                                                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1" />
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">{n.message}</p>
                                        <div className="flex items-center justify-between mt-2 pt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-2.5 h-2.5" />
                                                {new Date(n.created_at).toLocaleTimeString([], {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </span>
                                            {!n.is_read && (
                                                <button type="button" onClick={(e) => handleMarkAsRead(n.id, e)} className="hover:text-blue-700 transition" title="Mark as read">
                                                    <Check className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;