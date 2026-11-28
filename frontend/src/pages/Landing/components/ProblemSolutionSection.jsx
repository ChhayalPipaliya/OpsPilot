import React from "react";
import { Users, FileText, UserCheck, CheckCircle2, CreditCard } from "lucide-react";

export const SyncOperationsSection = () => {
    return (
        <section id="features" className="py-14 lg:py-20 bg-transparent overflow-hidden">
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 xl:gap-8 items-center">
                    <div className="lg:col-span-4 text-left">
                        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#1D68FE] dark:text-blue-400 font-sans mb-3.5">
                            HOW OPSPILOT WORKS
                        </span>
                        <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-[#022456] dark:text-white tracking-tight leading-[1.14] mb-4 font-heading">
                            Operations, finally<br />in sync
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-6 max-w-sm">
                            From the first customer request to the final invoice, OpsPilot brings your people, processes and customers together — all in one streamlined platform.
                        </p>
                        <div className="relative inline-block pt-1">
                            <p className="font-handwriting text-[23px] sm:text-[25px] font-bold text-[#1D4ED8] dark:text-blue-400 leading-[1.2] -rotate-3">
                                Simpler processes.<br />Stronger business.
                            </p>
                            <svg className="w-10 h-10 text-[#1D4ED8] dark:text-blue-400 ml-auto -mt-2 transform translate-x-3" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                                <path d="M 8,26 C 18,32 28,26 30,12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                                <path d="M 23,10 L 30,12 L 31,19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                    </div>
                    <div className="lg:col-span-4 text-left lg:border-l lg:border-slate-200/80 lg:dark:border-slate-800/80 lg:pl-8">
                        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {[
                                {
                                    num: "01",
                                    title: "Centralize Operations",
                                    desc: "Bring your team, services and customers under one platform.",
                                },
                                {
                                    num: "02",
                                    title: "Automate & Coordinate",
                                    desc: "Assign jobs, manage schedules and keep everyone aligned.",
                                },
                                {
                                    num: "03",
                                    title: "Deliver Better Service",
                                    desc: "Track progress, collect feedback and grow your business.",
                                },
                            ].map((step, idx) => (
                                <div key={idx} className="flex items-start gap-4 sm:gap-5 py-5 first:pt-0 last:pb-0 group">
                                    <div className="w-11 h-11 rounded-full bg-blue-50/90 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800 text-[#1D68FE] dark:text-blue-400 font-bold flex items-center justify-center text-sm shrink-0 select-none shadow-xs group-hover:scale-105 transition-transform">
                                        {step.num}
                                    </div>
                                    <div className="pt-0.5">
                                        <h3 className="text-base sm:text-[17px] font-bold text-[#022456] dark:text-white mb-1.5 leading-snug">
                                            {step.title}
                                        </h3>
                                        <p className="text-[13px] text-slate-500 dark:text-slate-400 font-normal leading-relaxed max-w-sm">
                                            {step.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="lg:col-span-4 flex items-center justify-center">
                        <div className="relative w-full max-w-[420px] h-[410px] flex items-center justify-center select-none py-2">
                            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 420 410">
                                <defs>
                                    <marker id="wfArrowTree" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                                        <path d="M 1.5,1.5 L 6,4 L 1.5,6.5" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                    </marker>
                                </defs>
                                <path d="M 210,72 L 210,110" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#wfArrowTree)" />
                                <path d="M 180,145 C 120,145 75,175 75,212" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#wfArrowTree)" />
                                <path d="M 240,145 C 300,145 345,175 345,212" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#wfArrowTree)" />
                                <path d="M 75,290 C 75,335 145,342 175,342" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#wfArrowTree)" />
                                <path d="M 345,290 C 345,335 275,342 245,342" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#wfArrowTree)" />
                            </svg>
                            <div className="absolute top-1 left-1/2 -translate-x-1/2 flex flex-col items-center z-10">
                                <div className="w-[58px] h-[58px] rounded-full bg-white dark:bg-slate-900 border border-blue-200/90 dark:border-blue-800 flex items-center justify-center text-[#1D68FE] dark:text-blue-400 shadow-xs hover:scale-105 transition-transform duration-200">
                                    <Users className="w-5 h-5" />
                                </div>
                                <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 whitespace-nowrap">Customer Request</span>
                            </div>
                            <div className="absolute top-[115px] left-1/2 -translate-x-1/2 flex flex-col items-center z-10">
                                <div className="w-[58px] h-[58px] rounded-full bg-white dark:bg-slate-900 border border-blue-200/90 dark:border-blue-800 flex items-center justify-center text-[#1D68FE] dark:text-blue-400 shadow-xs hover:scale-105 transition-transform duration-200">
                                    <FileText className="w-5 h-5" />
                                </div>
                                <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 whitespace-nowrap">Job Created</span>
                            </div>
                            <div className="absolute top-[215px] left-2 sm:left-3 flex flex-col items-center z-10">
                                <div className="w-[58px] h-[58px] rounded-full bg-white dark:bg-slate-900 border border-blue-200/90 dark:border-blue-800 flex items-center justify-center text-[#1D68FE] dark:text-blue-400 shadow-xs hover:scale-105 transition-transform duration-200">
                                    <UserCheck className="w-5 h-5" />
                                </div>
                                <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 whitespace-nowrap">Technician Assigned</span>
                            </div>
                            <div className="absolute top-[215px] right-2 sm:right-3 flex flex-col items-center z-10">
                                <div className="w-[58px] h-[58px] rounded-full bg-white dark:bg-slate-900 border border-blue-200/90 dark:border-blue-800 flex items-center justify-center text-[#1D68FE] dark:text-blue-400 shadow-xs hover:scale-105 transition-transform duration-200">
                                    <CheckCircle2 className="w-5 h-5 stroke-[2.2]" />
                                </div>
                                <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 whitespace-nowrap">Service Completed</span>
                            </div>
                            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex flex-col items-center z-10">
                                <div className="w-[58px] h-[58px] rounded-full bg-white dark:bg-slate-900 border border-blue-200/90 dark:border-blue-800 flex items-center justify-center text-[#1D68FE] dark:text-blue-400 shadow-xs hover:scale-105 transition-transform duration-200">
                                    <CreditCard className="w-5 h-5" />
                                </div>
                                <span className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 whitespace-nowrap">Invoice & Payment</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default SyncOperationsSection;