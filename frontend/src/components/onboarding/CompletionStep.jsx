import React from "react";
import { CheckCircle2, ArrowRight, Zap, Layers, Globe } from "lucide-react";
import { Button } from "../ui";

export const CompletionStep = ({ summary, onComplete, loading }) => {
    return (
        <div className="space-y-4 text-center max-w-xl mx-auto py-2 animate-in fade-in duration-300">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center text-emerald-700 dark:text-emerald-300 mx-auto shadow-xl shadow-emerald-950/50">
                <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Your OpsPilot Workspace is Ready!</h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-2 leading-relaxed">
                    Default services, custom fields, and operational workflows have been initialized for{" "}
                    <strong className="text-slate-900 dark:text-white font-semibold">{summary?.organization?.businessName || "Your Business"}</strong>
                    .
                </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                    <span className="text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px] block">Industry Trade</span>
                    <span className="text-slate-900 dark:text-white font-bold flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                        {summary?.businessType?.name || "AC / HVAC"}
                    </span>
                </div>
                <div className="space-y-1">
                    <span className="text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px] block">Active Services</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        {summary?.servicesSummary?.enabled || summary?.servicesSummary?.total || 6}{" "}Configured
                    </span>
                </div>
                <div className="space-y-1">
                    <span className="text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px] block">Billing Currency</span>
                    <span className="text-slate-800 dark:text-slate-100 font-medium">{summary?.settings?.currency || "INR"} (₹)</span>
                </div>
                <div className="space-y-1">
                    <span className="text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px] block">Timezone</span>
                    <span className="text-slate-800 dark:text-slate-100 font-medium flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        {summary?.settings?.timezone || "Asia/Kolkata"}
                    </span>
                </div>
            </div>
            <div className="pt-4">
                <Button type="button" variant="primary" size="lg" fullWidth loading={loading} onClick={onComplete} iconRight={ArrowRight} className="shadow-xl shadow-blue-600/20 py-3.5">
                    Launch Business Workspace
                </Button>
            </div>
        </div>
    );
};

export default CompletionStep;