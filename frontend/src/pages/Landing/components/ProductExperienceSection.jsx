import React from "react";
import {
    ArrowRight, Check, LayoutDashboard, Briefcase, Users, Wrench, Receipt, BarChart2, Settings,
    ChevronLeft, ChevronRight, Bell, MoreHorizontal, Search,
} from "lucide-react";
import { MockAvatar } from "./MockAvatar";

const NAV = [
    ["Dashboard", LayoutDashboard],
    ["Jobs", Briefcase],
    ["Customers", Users],
    ["Technicians", Wrench],
    ["Invoices", Receipt],
    ["Reports", BarChart2],
    ["Settings", Settings],
];

const JOBS = [
    { t: "AC Service", s: "Vikram Mehta • 10:30 AM", id: "#JOB-0012", st: "Pending", c: "bg-orange-50 text-orange-600 ring-orange-200" },
    { t: "Solar Installation", s: "Apex Tech Park • 01:00 PM", id: "#JOB-0013", st: "In Progress", c: "bg-blue-50 text-blue-600 ring-blue-200" },
    { t: "Plumbing Repair", s: "Sunita Sharma • 03:15 PM", id: "#JOB-0014", st: "Completed", c: "bg-emerald-50 text-emerald-600 ring-emerald-200" },
    { t: "Electrical Repair", s: "Rajesh Patel • 05:00 PM", id: "#JOB-0015", st: "Scheduled", c: "bg-indigo-50 text-indigo-600 ring-indigo-200" },
];

const TEAM = [
    ["Rohit Sharma", "AC Technician"],
    ["Amit Patel", "Electrician"],
    ["Sanjay Kumar", "CCTV Technician"],
    ["Vikash Singh", "Plumber"],
];

const DAYS = [
    [null, null, 1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10, 11, 12],
    [13, 14, 15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24, 25, 26],
    [27, 28, 29, 30, null, null, null],
];
const MARK = { 15: "blue", 9: "orange", 22: "green", 6: "dot-blue", 14: "dot-green", 24: "dot-orange", 3: "dot-green" };

const DashboardWindow = () => (
    <div className="relative h-[330px] w-[824px] rounded-[18px] border border-[#E1E7F1] bg-gradient-to-b from-white to-[#F6F8FC] shadow-[0_34px_60px_-34px_rgba(15,36,71,0.4)]" aria-hidden="true">
        <div className="absolute left-3 top-[10px] flex items-center gap-[5px]">
            <span className="h-[7px] w-[7px] rounded-full bg-[#FF5F57]" />
            <span className="h-[7px] w-[7px] rounded-full bg-[#FEBC2E]" />
            <span className="h-[7px] w-[7px] rounded-full bg-[#28C840]" />
        </div>
        <div className="absolute right-3 top-[34px] flex items-center gap-2">
            <Search className="h-3 w-3 text-slate-400" />
            <Bell className="h-3 w-3 text-slate-400" />
            <span className="h-[7px] w-[7px] rounded-full bg-slate-300" />
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-md bg-[#1D68FE]">
                <Users className="h-3 w-3 text-white" />
            </span>
        </div>
        <div className="absolute bottom-[8px] left-[6px] top-[29px] w-[101px] rounded-xl bg-[#0F2447] px-2.5 py-3">
            <div className="mb-3.5 flex items-center gap-1.5">
                <span className="flex h-[14px] w-[14px] items-center justify-center rounded-[5px] bg-[#1D68FE] text-[7px] font-bold text-white">O</span>
                <span className="font-heading text-[9.5px] font-bold text-white">OpsPilot</span>
            </div>
            {NAV.map(([label, Icon], i) => (
                <div key={label} className={`mb-[3px] flex h-[18.5px] items-center gap-1.5 rounded-md px-1.5 ${i === 0 ? "bg-white/12" : ""}`}>
                    <Icon className="h-[9px] w-[9px] text-white/75" />
                    <span className={`text-[8.5px] ${i === 0 ? "font-semibold text-white" : "text-white/70"}`}>{label}</span>
                </div>
            ))}
        </div>
        <div className="absolute bottom-[8px] left-[116px] right-[10px] top-[29px] flex">
            <div className="w-[306px] shrink-0 pt-[34px]">
                <p className="font-heading text-[10.5px] font-bold text-[#022456]">Service Jobs</p>
                <div className="mt-2 flex gap-3.5 border-b border-slate-200/80 text-[8.5px]">
                    {["All", "Pending", "In Progress", "Completed"].map((t, i) => (
                        <span key={t} className={`pb-1.5 ${i === 0 ? "border-b-2 border-[#1D68FE] font-semibold text-[#1D68FE]" : "text-slate-400"}`}>{t}</span>
                    ))}
                </div>
                <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white shadow-[0_6px_16px_-10px_rgba(15,36,71,0.25)]">
                    {JOBS.map((j, i) => (
                        <div key={j.id} className="flex h-[47px] items-center gap-2 px-2.5">
                            <MockAvatar variant={i} size={24} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-heading text-[10px] font-bold leading-tight text-[#022456]">{j.t}</p>
                                <p className="mt-[2px] truncate text-[7.5px] leading-none text-slate-400">{j.s}</p>
                            </div>
                            <span className="w-[44px] text-[7.5px] text-slate-400">{j.id}</span>
                            <span className={`rounded px-1.5 py-[2px] text-[7.5px] font-semibold ring-1 ${j.c}`}>{j.st}</span>
                            <span className="flex h-[16px] w-[16px] items-center justify-center rounded border border-slate-200 text-slate-400">
                                <MoreHorizontal className="h-2.5 w-2.5" />
                            </span>
                        </div>
                    ))}
                </div>
            </div>
            <div className="ml-3 w-[184px] shrink-0 border-l border-slate-200/80 px-5 pt-[34px]">
                <p className="font-heading text-[10.5px] font-bold text-[#022456]">Team Schedule</p>
                <p className="mt-0.5 text-[7.5px] text-slate-400">Today’s availability</p>
                <div className="mt-3.5 space-y-[13px]">
                    {TEAM.map(([n, r], i) => (
                        <div key={n} className="flex items-center gap-2">
                            <MockAvatar variant={i + 1} size={24} />
                            <div>
                                <p className="text-[9.5px] font-semibold leading-tight text-[#022456]">{n}</p>
                                <p className="mt-[2px] text-[7.5px] leading-none text-slate-400">{r}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex-1 pl-2 pt-[34px]">
                <div className="flex items-center justify-between">
                    <p className="font-heading text-[10.5px] font-bold text-[#022456]">April</p>
                    <span className="flex items-center gap-1 text-slate-400"><ChevronLeft className="h-2.5 w-2.5" /><ChevronRight className="h-2.5 w-2.5" /></span>
                </div>
                <div className="mt-2.5 grid grid-cols-7 text-center text-[7px] font-medium text-slate-400">
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
                </div>
                <div className="mt-1.5 grid grid-cols-7 gap-y-[10px] text-center text-[7.5px] text-slate-500">
                    {DAYS.flat().map((d, i) => {
                        const m = d && MARK[d];
                        return (
                            <span key={i} className="relative flex h-[16px] items-center justify-center">
                                {d && (
                                    <span className={
                                        m === "blue" ? "flex h-[15px] w-[15px] items-center justify-center rounded-full bg-[#1D68FE] font-semibold text-white"
                                        : m === "orange" ? "flex h-[15px] w-[15px] items-center justify-center rounded-md bg-orange-100 font-semibold text-orange-600"
                                        : m === "green" ? "flex h-[15px] w-[15px] items-center justify-center rounded-md bg-emerald-100 font-semibold text-emerald-600"
                                        : ""
                                    }>{d}</span>
                                )}
                                {m && m.startsWith("dot") && (
                                    <i className={`absolute bottom-[-3px] h-[3px] w-[3px] rounded-full ${m === "dot-blue" ? "bg-blue-500" : m === "dot-green" ? "bg-emerald-500" : "bg-orange-400"}`} />
                                )}
                            </span>
                        );
                    })}
                </div>
            </div>
        </div>
    </div>
);

export const ProductExperienceSection = () => (
    <section className="pb-6 pt-10 lg:pt-8">
        <div className="mx-auto w-full max-w-[1260px] px-4 sm:px-6 lg:px-0">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_824px] lg:gap-0">
                <div className="lg:pr-8 lg:pt-[26px]">
                    <span className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#1D68FE]">Product Preview</span>
                    <h2 className="mt-3 font-heading text-[30px] font-semibold leading-[1.2] text-[#022456]">
                        Everything You Need<br />in One Platform
                    </h2>
                    <p className="mt-2.5 max-w-[330px] text-[12.5px] leading-[22px] text-slate-500">
                        Get complete visibility and control with a unified dashboard designed for service companies.
                    </p>
                    <ul className="mt-4 space-y-[17px]">
                        {[
                            "Real-time job tracking",
                            "Team & customer management",
                            "Business reports & analytics",
                            "Secure and multi-tenant subscriptions",
                        ].map((t) => (
                            <li key={t} className="flex items-center gap-3 text-[13.5px] font-medium text-slate-600">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                                    <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                                {t}
                            </li>
                        ))}
                    </ul>
                    <button type="button" className="mt-5 inline-flex items-center gap-2 text-[13px] font-semibold text-[#1D68FE]">
                        Explore All Features <ArrowRight className="h-4 w-4" />
                    </button>
                </div>
                <div className="overflow-x-auto lg:overflow-visible">
                    <div className="relative isolate w-[824px] lg:pt-[46px]">
                        <span className="absolute -left-[53px] top-[220px] z-0 hidden h-[73px] w-[5px] rounded bg-[#2F76FF]/70 lg:block" />
                        <span className="absolute -left-[50px] top-[220px] z-0 hidden h-[133px] w-[64px] rounded-2xl bg-[#D9F28C] lg:block" />
                        <span className="absolute -left-[14px] top-[174px] z-0 hidden h-[165px] w-[44px] rounded-2xl bg-gradient-to-b from-[#2F76FF] to-[#1D5CF0] lg:block" />
                        <span className="absolute -right-[22px] top-[115px] z-0 hidden h-[224px] w-[44px] rounded-2xl bg-gradient-to-b from-[#2F76FF] to-[#1D5CF0] lg:block" />
                        <div className="relative z-10">
                            <DashboardWindow />
                        </div>
                        <div className="absolute left-[476px] top-0 z-20 hidden w-[238px] rounded-2xl bg-white px-4 py-3 text-[11.5px] leading-[17px] text-slate-700 shadow-[0_18px_36px_-18px_rgba(15,36,71,0.4)] lg:block">
                            Manage jobs, teams, customers and more — all in one place.
                        </div>
                        <svg className="absolute left-[446px] top-[6px] z-20 hidden lg:block" width="30" height="40" viewBox="0 0 30 40" fill="none" aria-hidden="true">
                            <path d="M22 4c-10 2-16 10-12 26" stroke="#1D68FE" strokeWidth="1.8" strokeLinecap="round" />
                            <path d="M4 26l6 8 6-8M18 8l5-5-1 7" stroke="#1D68FE" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </div>
                </div>
            </div>
        </div>
    </section>
);

export default ProductExperienceSection;