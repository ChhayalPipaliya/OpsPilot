import React from "react";
import { ArrowRight, Check, MapPin, Search, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MockAvatar } from "./MockAvatar";

const WaveArea = ({ id, stroke = "#3B82F6", points, className = "" }) => {
    const step = 100 / (points.length - 1);
    const line = points.map((y, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)} ${y}`).join(" ");
    return (
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} aria-hidden="true">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={stroke} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={`${line} L100 40 L0 40 Z`} fill={`url(#${id})`} />
            <path d={line} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
    );
};

const LaptopMockup = () => (
    <div className="relative w-[320px] max-w-full" style={{ perspective: "1100px" }}>
        <div style={{ transform: "rotateY(9deg) rotateX(1deg)", transformOrigin: "left center" }}>
            <div className="rounded-t-[14px] bg-[#0B1530] p-[5px] pb-0 shadow-[0_24px_50px_-18px_rgba(15,36,71,0.55)]">
                <div className="flex h-[286px] overflow-hidden rounded-t-[9px] bg-[#F6F8FC]">
                    <div className="w-[54px] shrink-0 bg-[#0F2447] px-2 py-2.5">
                        <div className="mb-3 flex items-center gap-1">
                            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#1D68FE]" />
                            <span className="h-1 w-6 rounded bg-white/70" />
                        </div>
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className={`mb-2 flex items-center gap-1 rounded px-1 py-[3px] ${i === 0 ? "bg-white/10" : ""}`}>
                                <span className="h-1.5 w-1.5 rounded-[2px] bg-white/60" />
                                <span className="h-[3px] flex-1 rounded bg-white/40" />
                            </div>
                        ))}
                    </div>
                    <div className="flex-1 p-2.5">
                        <p className="font-heading text-[8px] font-bold leading-none text-[#022456]">Good Morning, Admin</p>
                        <div className="mt-1.5 grid grid-cols-4 gap-1">
                            {[
                                ["Total Jobs", "24", "text-[#022456]"],
                                ["In Progress", "12", "text-[#1D68FE]"],
                                ["Completed", "10", "text-emerald-600"],
                                ["Pending", "2", "text-orange-500"],
                            ].map(([l, v, c]) => (
                                <div key={l} className="rounded border border-slate-200 bg-white px-1 py-[3px]">
                                    <p className="text-[4.5px] leading-none text-slate-400">{l}</p>
                                    <p className={`mt-0.5 text-[9px] font-bold leading-none ${c}`}>{v}</p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-1.5 grid grid-cols-[1.45fr_1fr] gap-1">
                            <div className="rounded border border-slate-200 bg-white p-1.5">
                                <p className="text-[5px] font-semibold text-[#022456]">Job Overview</p>
                                <WaveArea id="lap-a" points={[30, 24, 28, 16, 24, 10, 22, 6, 20, 12, 8, 14]} className="mt-1 h-[52px] w-full" />
                            </div>
                            <div className="rounded border border-slate-200 bg-white p-1.5">
                                <p className="text-[5px] font-semibold text-[#022456]">Recent Jobs</p>
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="mt-1 flex items-center gap-1">
                                        <MockAvatar variant={i} size={9} />
                                        <span className="h-[3px] flex-1 rounded bg-slate-300" />
                                        <span className={`h-[5px] w-[9px] rounded-sm ${["bg-emerald-200", "bg-orange-200", "bg-amber-200"][i]}`} />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="mt-1.5 grid grid-cols-[1.2fr_1fr] gap-1">
                            <div className="rounded border border-slate-200 bg-white p-1.5">
                                <p className="text-[5px] font-semibold text-[#022456]">Today’s Schedule</p>
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="mt-1.5 flex items-center gap-1">
                                        <span className="h-[3px] w-4 rounded bg-slate-300" />
                                        <span className="h-[3px] flex-1 rounded bg-slate-200" />
                                    </div>
                                ))}
                            </div>
                            <div className="rounded border border-slate-200 bg-white p-1.5">
                                <p className="text-[5px] font-semibold text-[#022456]">Revenue</p>
                                <WaveArea id="lap-b" stroke="#1D68FE" points={[34, 30, 32, 22, 28, 12, 24, 18, 8, 14, 4]} className="mt-1 h-[34px] w-full" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="mx-[-16px] h-[11px] rounded-b-[14px] bg-gradient-to-b from-[#DDE2EA] to-[#B7BFCC] shadow-[0_14px_20px_-8px_rgba(15,36,71,0.35)]">
                <div className="mx-auto h-[4px] w-[64px] rounded-b-md bg-[#AEB6C4]" />
            </div>
        </div>
    </div>
);

const PROVIDERS = [
    { name: "CoolTech Services", rating: "5.0", reviews: "120+" },
    { name: "Solar Experts", rating: "4.9", reviews: "95+" },
    { name: "Fresh Water Solutions", rating: "4.8", reviews: "110+" },
    { name: "Secure Systems", rating: "4.9", reviews: "85+" },
];

const PhoneMockup = () => (
    <div className="w-[206px] rounded-[34px] bg-[#0B0F1A] p-[6px] shadow-[0_30px_60px_-20px_rgba(15,36,71,0.5)]">
        <div className="relative h-[420px] overflow-hidden rounded-[28px] bg-[#F7F8FB] px-3 pt-8">
            <span className="absolute left-1/2 top-1.5 h-[17px] w-[72px] -translate-x-1/2 rounded-full bg-[#0B0F1A]" />
            <div className="absolute left-4 right-4 top-2 flex justify-between text-[7px] font-semibold text-slate-500">
                <span>9:41</span>
                <span>•••</span>
            </div>
            <div className="flex items-center justify-between">
                <p className="font-heading text-[11px] font-bold text-[#022456]">Service Providers</p>
                <Search className="h-3 w-3 text-slate-400" />
            </div>
            <div className="mt-2.5 flex gap-1.5">
                <span className="rounded-full bg-[#1D68FE] px-2.5 py-[3px] text-[8px] font-semibold text-white">All</span>
                <span className="rounded-full bg-white px-2.5 py-[3px] text-[8px] font-medium text-slate-500 ring-1 ring-slate-200">Plumbing</span>
                <span className="rounded-full bg-white px-2.5 py-[3px] text-[8px] font-medium text-slate-500 ring-1 ring-slate-200">Electrical</span>
            </div>
            <div className="mt-3 space-y-[7px]">
                {PROVIDERS.map((p, i) => (
                    <div key={p.name} className="flex items-center gap-2 rounded-xl bg-white p-2 shadow-[0_2px_8px_-3px_rgba(15,36,71,0.18)] ring-1 ring-slate-100">
                        <MockAvatar variant={i} size={30} />
                        <div className="min-w-0">
                            <p className="truncate font-heading text-[10px] font-bold leading-tight text-[#022456]">{p.name}</p>
                            <p className="mt-0.5 text-[8px] leading-none text-slate-500">
                                <span className="text-amber-400">★</span> <span className="font-semibold text-slate-700">{p.rating}</span> ({p.reviews} reviews)
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const CheckItem = ({ children, tone }) => (
    <li className="flex items-center gap-3 text-[13px] font-medium text-[#1E2F55]">
        <span className={`flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full text-white ${tone}`}>
            <Check className="h-3 w-3 stroke-[3]" />
        </span>
        <span>{children}</span>
    </li>
);

export const DualPanelSection = () => {
    const navigate = useNavigate();

    return (
        <section className="py-6">
            <div className="mx-auto w-full max-w-[1260px] px-4 sm:px-6 lg:px-0">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                    <div className="relative overflow-hidden rounded-3xl border border-[#DCE7FB] bg-gradient-to-br from-[#E4EEFD] via-[#EDF3FE] to-[#F5F8FF] p-8 pb-10 lg:h-[464px] lg:px-9 lg:pb-9 lg:pt-8">
                        <div className="relative z-10 lg:max-w-[340px]">
                            <span className="inline-block rounded-full bg-white/90 px-3 py-1 font-sans text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#1D68FE]">
                                For Service Companies
                            </span>
                            <h3 className="mt-3 font-heading text-[28px] font-semibold leading-tight text-[#022456]">SaaS Platform</h3>
                            <p className="mt-3 text-[13px] leading-[23px] text-slate-500">
                                Manage your entire service business with powerful tools and complete control.
                            </p>
                            <ul className="mt-5 space-y-[14px]">
                                {[
                                    "Company & team management",
                                    "Service catalogue & pricing",
                                    "Job scheduling & dispatch",
                                    "Invoices, payments & subscriptions",
                                    "Reports and business insights",
                                ].map((t) => (
                                    <CheckItem key={t} tone="bg-[#6E9CF7]">{t}</CheckItem>
                                ))}
                            </ul>
                            <button type="button" onClick={() => navigate("/register")}
                                className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-xl bg-gradient-to-b from-[#2F76FF] to-[#1D5CF0] px-6 text-[13px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(29,104,254,0.7)] transition hover:brightness-105"
                            >
                                Explore SaaS Platform <ArrowRight className="h-4 w-4" />
                            </button>
                        </div>
                        <svg className="absolute right-[44px] top-[60px] hidden lg:block" width="68" height="62" viewBox="0 0 96 86" fill="none" aria-hidden="true">
                            <path d="M6 52l22-12 14 10 40-34" stroke="#A3E635" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M70 14l12-2-2 13" stroke="#A3E635" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M2 80h78" stroke="#1D68FE" strokeWidth="2" strokeDasharray="10 8" strokeLinecap="round" />
                            <path d="M76 75l8 5-8 5" stroke="#1D68FE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <div className="mt-8 flex justify-center lg:mt-0 lg:block">
                            <div className="lg:absolute lg:bottom-[-2px] lg:left-[55%]">
                                <LaptopMockup />
                            </div>
                        </div>
                        <div className="absolute bottom-3 left-[62.5%] z-20 hidden rounded-xl bg-white px-4 py-2.5 shadow-[0_14px_30px_-12px_rgba(15,36,71,0.4)] lg:block">
                            <p className="text-[10px] font-medium text-slate-500">Total Jobs</p>
                            <p className="mt-0.5 flex items-center gap-3 font-heading text-[23px] font-bold leading-none text-[#022456]">
                                24 <TrendingUp className="h-4 w-4 text-emerald-500" />
                            </p>
                        </div>
                    </div>
                    <div className="relative overflow-hidden rounded-3xl border border-[#ECE8DD] bg-[#FBFAF6] p-8 pb-10 lg:h-[464px] lg:px-9 lg:pb-9 lg:pt-8">
                        <div className="relative z-10 lg:max-w-[340px]">
                            <span className="inline-block px-0.5 py-1 font-sans text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#1D68FE]">
                                For Customers
                            </span>
                            <h3 className="mt-3 font-heading text-[28px] font-semibold leading-tight text-[#022456]">Service Marketplace</h3>
                            <p className="mt-3 text-[13px] leading-[23px] text-slate-500">
                                Discover trusted service providers and explore services in your area.
                            </p>
                            <ul className="mt-5 space-y-[19px]">
                                {[
                                    "Find service providers near you",
                                    "Explore services and provider details",
                                    "View ratings and reviews",
                                    "Contact providers directly",
                                ].map((t) => (
                                    <CheckItem key={t} tone="bg-[#1D68FE]">{t}</CheckItem>
                                ))}
                            </ul>
                            <button type="button" onClick={() => navigate("/register")}
                                className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-xl border-[1.5px] border-[#8DB4FA] bg-white/70 px-6 text-[13px] font-semibold text-[#1D68FE] shadow-[0_0_0_4px_rgba(29,104,254,0.06)] transition hover:bg-white"
                            >
                                Explore Marketplace <ArrowRight className="h-4 w-4" />
                            </button>
                        </div>
                        <span className="absolute right-0 top-[268px] hidden h-[118px] w-[62px] rounded-l-[18px] bg-[#D9F09A]/80 lg:block" />
                        <span className="absolute -bottom-6 right-[-28px] hidden h-[120px] w-[120px] rounded-full bg-[#E6F5BE]/70 lg:block" />
                        <p className="absolute left-[71%] top-[92px] hidden -rotate-[7deg] font-handwriting text-[22px] font-bold leading-[22px] text-[#1D4ED8] lg:block">
                            Find the right<br />service, nearby
                        </p>
                        <svg className="absolute left-[85%] top-[170px] hidden lg:block" width="46" height="26" viewBox="0 0 46 26" fill="none" aria-hidden="true">
                            <path d="M4 20c8-14 24-18 38-10" stroke="#1D68FE" strokeWidth="1.8" strokeLinecap="round" />
                            <path d="M38 4l5 6-8 2M8 14l-5 7 9 0" stroke="#1D68FE" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <div className="mt-8 flex justify-center lg:mt-0 lg:block">
                            <div className="lg:absolute lg:left-[56%] lg:top-[170px]">
                                <PhoneMockup />
                            </div>
                        </div>
                        <div className="absolute left-[91%] top-[262px] z-20 hidden h-11 w-11 items-center justify-center rounded-full bg-gradient-to-b from-[#9CC1FC] to-[#5C94F6] text-white shadow-[0_12px_24px_-8px_rgba(29,104,254,0.6)] lg:flex">
                            <MapPin className="h-5 w-5" />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default DualPanelSection;