import React from "react";
import { FileText, UserCheck, CheckCircle2, CreditCard } from "lucide-react";

const workflowSteps = [
    {
        num: "01",
        title: "Request Received",
        desc: "Customer raises a service request with details.",
        icon: FileText,
    },
    {
        num: "02",
        title: "Job Assigned",
        desc: "Best technician is assigned based on skills and location.",
        icon: UserCheck,
    },
    {
        num: "03",
        title: "Service Completed",
        desc: "Work is completed, verified and approved.",
        icon: CheckCircle2,
    },
    {
        num: "04",
        title: "Invoice & Payment",
        desc: "Invoice is generated and payment is processed.",
        icon: CreditCard,
    },
];

export const HowItWorksSection = () => {
    return (
        <section id="how-it-works" className="py-14 lg:py-20 bg-transparent">
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-3xl mx-auto mb-14 lg:mb-16">
                    <span className="inline-block text-xs font-bold uppercase tracking-[0.1em] text-[#1D68FE] dark:text-blue-400 font-sans mb-3">SIMPLE PROCESS</span>
                    <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold text-[#022456] dark:text-white tracking-tight leading-tight mb-3 font-heading">From request to resolution</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base leading-relaxed max-w-3xl lg:max-w-none mx-auto whitespace-normal lg:whitespace-nowrap">A clear and efficient workflow to keep your service business running smoothly.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6 xl:gap-8 relative">
                    {workflowSteps.map((step, idx) => {
                        const Icon = step.icon;
                        const isLast = idx === workflowSteps.length - 1;
                        return (
                            <div key={step.num} className="relative flex flex-col items-start text-left">
                                <div className="relative w-full flex items-center mb-5">
                                    <div className="w-[74px] h-[74px] sm:w-[76px] sm:h-[76px] rounded-[22px] bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_2px_10px_rgba(2,36,86,0.04)] flex items-center justify-center shrink-0 text-[#1D68FE] dark:text-blue-400 relative group-hover:border-blue-200 dark:group-hover:border-blue-800 transition-colors">
                                        <Icon className="w-7 h-7 stroke-[1.8]" />
                                        <div className="absolute -top-2.5 -right-2.5 w-[30px] h-[30px] rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex items-center justify-center text-xs font-bold text-[#1D68FE] dark:text-blue-400 z-10">
                                            {step.num}
                                        </div>
                                    </div>
                                    {!isLast && (
                                        <div className="hidden lg:flex flex-1 items-center justify-center px-4 xl:px-6 pointer-events-none">
                                            <svg width="112" height="12" viewBox="0 0 112 12" fill="none" className="w-full max-w-[120px] h-3 text-[#1D68FE] dark:text-blue-400" >
                                                <line x1="0" y1="6" x2="106" y2="6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                                                <path d="M100 2L106 6L100 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-base font-semibold text-[#022456] dark:text-white mb-1.5 leading-snug">{step.title}</h3>
                                    <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-[215px]">{step.desc}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default HowItWorksSection;