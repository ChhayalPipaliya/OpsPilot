import React from "react";
import { CheckCircle2, Clock, UserCheck, MapPin, Search, Wrench, Camera, FileCheck, ShieldCheck, DollarSign } from "lucide-react";

const STEP_TYPE_ICONS = { request: Clock, scheduling: Clock, assignment: UserCheck, technician_arrival: MapPin, diagnosis: Search, work: Wrench, parts: Wrench, before_photo: Camera, after_photo: Camera, customer_approval: ShieldCheck, otp_verification: ShieldCheck, completion: CheckCircle2, invoice: FileCheck, payment: DollarSign };
export const WorkflowStepList = ({ workflow, className = "" }) => {
    if (!workflow || !workflow.steps || workflow.steps.length === 0) {
        return (
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">No workflow steps configured.</div>
        );
    }

    const steps = workflow.steps;
    return (
        <div className={`space-y-3 ${className}`}>
            <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">{workflow.name}</h4>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300">v{workflow.version || 1} • {steps.length} Steps</span>
            </div>
            <div className="relative pl-6 space-y-3 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100">
                {steps.map((step, idx) => {
                    const IconComponent = STEP_TYPE_ICONS[step.stepType] || CheckCircle2;
                    const isLast = idx === steps.length - 1;

                    return (
                        <div key={step.id || step.stepKey} className="relative flex items-start gap-3 group">
                            <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-white border border-blue-500/60 flex items-center justify-center text-[10px] font-bold text-blue-700 dark:text-blue-300 z-10 group-hover:scale-110 transition-transform">{step.sortOrder || idx + 1}</div>
                            <div className="flex-1 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 transition-colors flex items-center justify-between text-left">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 flex items-center justify-center text-blue-700 dark:text-blue-300"><IconComponent className="w-3.5 h-3.5" /></div>
                                    <div>
                                        <span className="text-xs font-semibold text-slate-900 dark:text-white block">{step.stepName}</span>
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono capitalize">{step.stepType?.replace(/_/g, " ")}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {step.isRequired && (
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 font-medium">Required</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default WorkflowStepList;