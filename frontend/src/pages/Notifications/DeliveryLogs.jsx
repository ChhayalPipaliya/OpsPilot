import React from "react";
import { DeliveryLogTable } from "../../components/notifications/DeliveryLogTable";

export const DeliveryLogs = () => {
    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white font-heading tracking-tight">Notification Delivery Logs & Audit Trail</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Real-time delivery status, carrier dispatch IDs, failure codes, and retry diagnostics.</p>
                </div>
            </div>
            <DeliveryLogTable />
        </div>
    );
};

export default DeliveryLogs;