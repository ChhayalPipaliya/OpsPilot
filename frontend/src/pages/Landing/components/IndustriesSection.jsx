import React from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

const topIndustries = [
    {
        id: "ac_hvac",
        name: "AC / HVAC",
        sub: "Services",
        image: "/images/industries/ac.jpg",
        fallbackEmoji: "❄️",
        cardBg: "bg-gradient-to-r from-slate-50 via-white to-blue-50/30",
        border: "border-slate-200/80",
        flexSpan: "sm:flex-[1.35]",
    },
    {
        id: "solar",
        name: "Solar",
        sub: "Services",
        image: "/images/industries/solar.jpg",
        fallbackEmoji: "☀️",
        hasSunIcon: true,
        cardBg: "bg-gradient-to-br from-sky-50/80 via-blue-50/40 to-white",
        border: "border-sky-200/70",
        flexSpan: "sm:flex-1",
    },
    {
        id: "water_purifier",
        name: "RO / Water",
        sub: "Purifier Services",
        image: "/images/industries/water_purifier.jpg",
        fallbackEmoji: "💧",
        cardBg: "bg-gradient-to-br from-slate-50 via-white to-sky-50/30",
        border: "border-slate-200/80",
        flexSpan: "sm:flex-1",
    },
];

const bottomIndustries = [
    {
        id: "cctv",
        name: "CCTV / Security",
        sub: "Services",
        image: "/images/industries/cctv.jpg",
        fallbackEmoji: "📹",
        cardBg: "bg-slate-50/90",
        border: "border-slate-200/80",
    },
    {
        id: "appliance",
        name: "Appliance",
        sub: "Repair",
        image: "/images/industries/appliance.jpg",
        fallbackEmoji: "🔌",
        cardBg: "bg-stone-50/80",
        border: "border-slate-200/80",
    },
    {
        id: "plumbing",
        name: "Plumbing",
        sub: "Services",
        image: "/images/industries/plumbing.jpg",
        fallbackEmoji: "🔧",
        cardBg: "bg-sky-50/70",
        border: "border-blue-200/70",
    },
    {
        id: "electrical",
        name: "Electrical",
        sub: "Services",
        image: "/images/industries/electrical.jpg",
        fallbackEmoji: "⚡",
        cardBg: "bg-amber-50/50",
        border: "border-amber-200/60",
    },
    {
        id: "cleaning",
        name: "Cleaning",
        sub: "Services",
        image: "/images/industries/cleaning.jpg",
        fallbackEmoji: "✨",
        cardBg: "bg-emerald-50/50",
        border: "border-emerald-200/60",
    },
];

export const IndustriesSection = () => {
    return (
        <section id="industries" className="py-12 lg:py-16 bg-transparent">
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-0">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                    <div className="lg:col-span-4 text-left">
                        <span className="inline-block text-xs font-bold uppercase tracking-[0.08em] text-[#1D68FE] dark:text-blue-400 font-sans mb-3">8+ INDUSTRIES</span>
                        <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold text-[#022456] dark:text-white tracking-tight leading-[1.14] mb-4 font-heading">
                            One Platform.<br />
                            Eight Industries.
                        </h2>
                        <p className="text-slate-500 dark:text-slate-400 leading-relaxed text-sm sm:text-base mb-6 max-w-sm">OpsPilot supports multiple service industries, helping you manage operations and grow your business — all from a single platform.</p>
                        <a href="#features" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1D68FE] dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors group">
                            Explore All Industries<ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                        </a>
                    </div>
                    <div className="lg:col-span-8 space-y-3.5">
                        <div className="flex flex-col sm:flex-row gap-3.5">
                            {topIndustries.map((ind) => (
                                <div key={ind.id} className={`${ind.flexSpan} min-w-0 h-[175px] relative rounded-2xl ${ind.cardBg} ${ind.border} border overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_20px_rgba(2,36,86,0.08)] hover:-translate-y-0.5 transition-all duration-300 group`}>
                                    <img src={ind.image} alt={ind.name} className="absolute inset-0 w-full h-full object-cover object-right group-hover:scale-105 transition-transform duration-500"
                                        onError={(e) => {
                                            e.target.style.display = "none";
                                            if (e.target.nextSibling) e.target.nextSibling.style.display = "flex";
                                        }}
                                    />
                                    <div className="hidden absolute inset-0 items-center justify-center text-3xl bg-slate-100">{ind.fallbackEmoji}</div>
                                    <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/45 to-transparent pointer-events-none" />
                                    <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                                        <div className="relative">
                                            <h3 className="text-sm sm:text-[15px] font-bold text-[#022456] leading-tight">{ind.name}</h3>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <p className="text-xs font-normal text-slate-500 leading-tight">{ind.sub}</p>
                                                {ind.hasSunIcon && <span className="text-[11px] leading-none">☀️</span>}
                                            </div>
                                        </div>
                                        <div className="flex justify-start">
                                            <div className="w-6 h-6 rounded-full bg-[#bef264] text-[#166534] flex items-center justify-center shadow-xs group-hover:scale-110 transition-all duration-200">
                                                <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                            {bottomIndustries.map((ind) => (
                                <div key={ind.id} className={`relative rounded-2xl ${ind.cardBg} ${ind.border} border overflow-hidden h-[240px] min-w-0 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_20px_rgba(2,36,86,0.08)] hover:-translate-y-0.5 transition-all duration-300 group`}>
                                    <img src={ind.image} alt={ind.name} className="absolute inset-0 w-full h-full object-cover object-bottom group-hover:scale-105 transition-transform duration-500"
                                        onError={(e) => {
                                            e.target.style.display = "none";
                                            if (e.target.nextSibling) e.target.nextSibling.style.display = "flex";
                                        }}
                                    />
                                    <div className="hidden absolute inset-0 items-center justify-center text-2xl bg-slate-100">{ind.fallbackEmoji}</div>
                                    <div className="absolute inset-0 bg-gradient-to-b from-white/90 via-white/30 to-transparent pointer-events-none" />
                                    <div className="relative z-10 h-full p-3.5 flex flex-col justify-between">
                                        <div>
                                            <h4 className="text-xs sm:text-[13px] font-bold text-[#022456] leading-snug">{ind.name}</h4>
                                            <p className="text-[11px] font-normal text-slate-500 leading-tight mt-0.5">{ind.sub}</p>
                                        </div>
                                        <div className="flex justify-start">
                                            <div className="w-5 h-5 rounded-full bg-[#bef264] text-[#166534] flex items-center justify-center shadow-xs group-hover:scale-110 transition-all duration-200">
                                                <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default IndustriesSection;