import React from "react";
import { Building2, Sliders, Wrench, Settings, CheckCircle2 } from "lucide-react";

const STEPS = [
    { id: 1, key: "profile", label: "Business Profile", icon: Building2 },
    { id: 2, key: "business_type", label: "Industry Trade", icon: Sliders },
    { id: 3, key: "services", label: "Default Services", icon: Wrench },
    { id: 4, key: "settings", label: "Preferences", icon: Settings },
    { id: 5, key: "completion", label: "Ready", icon: CheckCircle2 },
];

export const OnboardingProgress = ({
    currentStep,
    completed = false,
}) => {
    return (
        <div className="w-full py-4 mb-6">
            <div className="flex items-center justify-between relative max-w-2xl mx-auto px-4">
                <div className="absolute left-10 right-10 top-1/2 -translate-y-1/2 h-0.5 bg-slate-100 dark:bg-slate-800 -z-0" />
                <div className="absolute left-10 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-500 -z-0"
                    style={{ width: `${Math.min(100, Math.max(0, ((currentStep - 1) / (STEPS.length - 1)) * 100))}%` }}
                />
                {STEPS.map((s) => {
                    const Icon = s.icon;
                    const isDone = completed || s.id < currentStep;
                    const isCurrent = s.id === currentStep;

                    return (
                        <div key={s.id} className="flex flex-col items-center gap-2 relative z-10 select-none group">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${isDone
                                    ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                                    : isCurrent
                                        ? "bg-white border-2 border-blue-500 text-blue-700 shadow-lg shadow-blue-500/20"
                                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                            </div>
                            <span className={`text-[11px] font-medium hidden sm:block ${isCurrent ? "text-white font-semibold" : isDone ? "text-slate-700 dark:text-slate-200" : "text-slate-500 dark:text-slate-400"}`}>
                                {s.label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default OnboardingProgress;