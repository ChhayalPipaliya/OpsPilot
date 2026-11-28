import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export const CtaSection = () => {
    const navigate = useNavigate();

    return (
        <section className="py-6 lg:py-10 bg-transparent">
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="relative rounded-[28px] sm:rounded-[32px] bg-gradient-to-r from-blue-50/80 via-sky-50/60 to-blue-50/80 dark:from-slate-900 dark:via-blue-950/40 dark:to-slate-900 border border-blue-100/90 dark:border-slate-800 py-8 px-6 sm:px-10 lg:px-12 overflow-hidden text-center shadow-xs flex flex-col justify-center min-h-[216px]">
                    <div className="absolute left-8 lg:left-14 top-1/2 -translate-y-1/2 hidden md:block text-left pointer-events-none select-none">
                        <p className="font-handwriting text-[23px] sm:text-[25px] font-bold text-[#1D4ED8] dark:text-blue-400 leading-[1.18] -rotate-6">
                            Build. Manage.<br />Grow.
                        </p>
                        <svg className="w-8 h-8 text-[#1D4ED8] dark:text-blue-400 mt-1 ml-4" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                            <path d="M 4,8 C 12,18 20,16 26,10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                            <path d="M 20,7 L 26,10 L 25,16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </div>
                    <div className="absolute -top-10 -right-8 w-52 h-52 pointer-events-none overflow-hidden select-none hidden sm:block">
                        <div className="absolute top-4 right-4 w-24 h-24 rounded-full bg-[#1D68FE] opacity-90 dark:opacity-60 z-10" />
                        <div className="absolute top-12 right-10 w-28 h-14 rounded-full bg-[#bef264] opacity-95 dark:opacity-70 z-0 transform -rotate-12" />
                        <svg className="absolute inset-0 w-full h-full text-blue-300 dark:text-blue-400/40 z-20" viewBox="0 0 180 180" fill="none" aria-hidden="true">
                            <pattern id="ctaDotGrid" x="0" y="0" width="9" height="9" patternUnits="userSpaceOnUse">
                                <circle cx="2" cy="2" r="1.1" fill="currentColor" opacity="0.6" />
                            </pattern>
                            <rect x="25" y="25" width="45" height="45" fill="url(#ctaDotGrid)" />
                            <line x1="15" y1="130" x2="130" y2="15" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 4" strokeLinecap="round" opacity="0.8" />
                        </svg>
                    </div>
                    <div className="max-w-2xl mx-auto relative z-10">
                        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1D68FE] dark:text-blue-400 font-sans mb-1.5">
                            GET STARTED TODAY
                        </span>
                        <h2 className="text-xl sm:text-2xl lg:text-[29px] font-bold text-[#022456] dark:text-white tracking-tight leading-tight mb-2 font-heading whitespace-normal lg:whitespace-nowrap">
                            Your Service Business Deserves a Better Platform
                        </h2>
                        <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm leading-relaxed mb-6 max-w-xl mx-auto">
                            Join OpsPilot and take your service operations to the next level.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3.5">
                            <button onClick={() => navigate("/register")}
                                className="w-[150px] h-[48px] bg-[#1D68FE] text-white font-semibold rounded-full hover:bg-blue-700 transition-all shadow-md shadow-blue-600/25 hover:shadow-blue-600/35 hover:-translate-y-0.5 text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                Get Started Free <ArrowRight className="w-4 h-4" />
                            </button>
                            <button onClick={() => navigate("/contact")}
                                className="w-[150px] h-[48px] bg-[#EAF1FF] dark:bg-blue-950/50 text-[#1D68FE] dark:text-blue-300 font-semibold rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-all border border-[#1D68FE] dark:border-blue-500 shadow-xs text-[13px] hover:-translate-y-0.5 flex items-center justify-center cursor-pointer"
                            >
                                Contact Sales
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default CtaSection;