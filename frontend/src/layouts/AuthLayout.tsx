import React from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { 
    Compass, CheckCircle2, ShieldCheck, Zap, ArrowLeft, 
    Smartphone, Sparkles, Users, KeyRound, RefreshCw, LucideIcon 
} from "lucide-react";
import { ThemeToggle } from "../components/ui";

interface HighlightItem {
    title: string;
    desc: string;
    icon: LucideIcon;
}

interface AuthContent {
    badgeText: string;
    badgeIcon: LucideIcon;
    badgeClass: string;
    iconClass: string;
    iconBoxClass: string;
    title: string;
    desc: string;
    highlights: HighlightItem[];
    footerStatus: string;
}

export const AuthLayout: React.FC = () => {
    const location = useLocation();
    const pathname = location.pathname.toLowerCase();

    // Dynamically customize left sidebar content based on route
    const getContent = (): AuthContent => {
        if (pathname.includes("register")) {
            return {
                badgeText: "Start Your 14-Day Free Trial",
                badgeIcon: Sparkles,
                badgeClass: "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300",
                iconClass: "text-emerald-600 dark:text-emerald-400",
                iconBoxClass: "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80",
                title: "Launch your service operations in minutes.",
                desc: "Set up your organization, customize trade workflows, invite your dispatchers and technicians, and begin managing jobs today.",
                highlights: [
                    {
                        title: "Instant 2-Minute Onboarding",
                        desc: "Pre-built operational templates tailored for HVAC, Solar, RO, CCTV, Electrical & Cleaning.",
                        icon: Zap,
                    },
                    {
                        title: "Multi-Role Team Collaboration",
                        desc: "Dedicated role portals for Admins, Dispatchers, Technicians, and Direct Customers.",
                        icon: Users,
                    },
                    {
                        title: "No Credit Card Required",
                        desc: "Instant access to real-time job dispatching, quotation builder, and customer OTP sign-offs.",
                        icon: CheckCircle2,
                    },
                ],
                footerStatus: "Zero Setup Fee • Instant Activation",
            };
        }

        if (pathname.includes("forgot-password") || pathname.includes("reset-password")) {
            return {
                badgeText: "Enterprise Security & Access Recovery",
                badgeIcon: KeyRound,
                badgeClass: "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300",
                iconClass: "text-amber-600 dark:text-amber-400",
                iconBoxClass: "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/80",
                title: "Fast & secure account access recovery.",
                desc: "Verify your registered business identity to reset your credentials and protect your service company's confidential records.",
                highlights: [
                    {
                        title: "Encrypted Verification Code",
                        desc: "Receive a secure, time-sensitive verification code directly in your registered work email.",
                        icon: KeyRound,
                    },
                    {
                        title: "Tenant & Customer Protection",
                        desc: "Strict multi-tenant isolation ensures your invoices, customer data, and technician jobs stay safe.",
                        icon: ShieldCheck,
                    },
                    {
                        title: "Zero Downtime Restoration",
                        desc: "Quickly regain access to your dispatch console and get right back to managing your operations.",
                        icon: RefreshCw,
                    },
                ],
                footerStatus: "End-to-End Encrypted Verification",
            };
        }

        // Default: Login
        return {
            badgeText: "Built for Modern Field Service Companies",
            badgeIcon: ShieldCheck,
            badgeClass: "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/80 text-blue-700 dark:text-blue-300",
            iconClass: "text-blue-600 dark:text-blue-400",
            iconBoxClass: "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/80",
            title: "Scale your service operations without the chaos.",
            desc: "Manage dispatch, track field technicians in real time, capture digital evidence, and streamline customer payments on a single platform.",
            highlights: [
                {
                    title: "Configurable Multi-Trade SaaS",
                    desc: "Dynamic workflows & custom fields tailored for HVAC, Solar, RO, CCTV, and more.",
                    icon: Zap,
                },
                {
                    title: "Digital Service Proof & OTP",
                    desc: "Capture before/after photos, GPS arrival stamps, and customer OTP sign-offs.",
                    icon: Smartphone,
                },
                {
                    title: "Automated AMC & Repeat Revenue",
                    desc: "Never miss an annual maintenance renewal, warranty deadline, or routine service visit.",
                    icon: CheckCircle2,
                },
            ],
            footerStatus: "Multi-tenant SaaS Architecture",
        };
    };

    const content = getContent();
    const BadgeIcon = content.badgeIcon;

    return (
        <div className="min-h-screen lg:h-screen flex bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden lg:overflow-hidden">
            <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-600/5 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none -z-10" />
            <div className="absolute bottom-10 left-1/4 w-96 h-96 bg-indigo-600/5 dark:bg-indigo-600/10 rounded-full blur-3xl pointer-events-none -z-10" />
            
            {/* Left Showcase Banner */}
            <div className="hidden lg:flex lg:w-5/12 xl:w-1/2 bg-slate-100/50 dark:bg-slate-900/50 border-r border-slate-200 dark:border-slate-800 p-6 xl:p-10 flex-col justify-between relative overflow-hidden">
                <div className="absolute inset-0 bg-grid-pattern opacity-60 pointer-events-none" />
                
                {/* Header Logo */}
                <div className="relative z-10">
                    <Link to="/" className="flex items-center gap-3 group inline-flex">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 p-0.5 shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform duration-200">
                            <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[10px] flex items-center justify-center">
                                <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400 transform -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                            </div>
                        </div>
                        <div>
                            <span className="font-extrabold text-xl xl:text-2xl tracking-tight text-slate-900 dark:text-white font-heading">
                                Ops<span className="text-blue-600 dark:text-blue-400">Pilot</span>
                            </span>
                            <span className="block text-[11px] xl:text-xs text-slate-500 dark:text-slate-400 -mt-0.5 tracking-wider uppercase font-semibold">
                                Field Operations Platform
                            </span>
                        </div>
                    </Link>
                </div>

                {/* Dynamic Center Content */}
                <div key={pathname} className="relative z-10 my-auto py-2 xl:py-6 max-w-lg transition-all duration-300">
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold mb-3 xl:mb-5 ${content.badgeClass}`}>
                        <BadgeIcon className={`w-3.5 h-3.5 ${content.iconClass}`} />
                        <span>{content.badgeText}</span>
                    </div>

                    <h1 className="text-2xl xl:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight mb-2.5 xl:mb-3 font-heading">
                        {content.title}
                    </h1>

                    <p className="text-slate-600 dark:text-slate-400 text-xs xl:text-sm leading-relaxed mb-4 xl:mb-6">
                        {content.desc}
                    </p>

                    <div className="space-y-2 xl:space-y-3">
                        {content.highlights.map((item, index) => {
                            const Icon = item.icon;
                            return (
                                <div key={index} className="flex items-start gap-3 p-2.5 xl:p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-xs transition-all hover:border-slate-300 dark:hover:border-slate-600">
                                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${content.iconBoxClass}`}>
                                        <Icon className={`w-4 h-4 ${content.iconClass}`} />
                                    </div>
                                    <div className="text-left">
                                        <h2 className="text-xs xl:text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h2>
                                        <p className="text-[11px] xl:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Footer Bar */}
                <div className="relative z-10 pt-3 xl:pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="font-medium text-slate-600 dark:text-slate-300">{content.footerStatus}</span>
                    </div>
                    <Link to="/" className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to website</span>
                    </Link>
                </div>
            </div>

            {/* Right Form Area */}
            <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 lg:p-6 xl:p-8 overflow-y-auto bg-slate-50 dark:bg-[#030712]">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 lg:invisible">
                        <Link to="/" className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-blue-600 p-0.5 flex items-center justify-center">
                                <Compass className="w-4 h-4 text-white transform -rotate-45" />
                            </div>
                            <span className="font-bold text-base text-slate-900 dark:text-white font-heading">
                                Ops<span className="text-blue-600 dark:text-blue-400">Pilot</span>
                            </span>
                        </Link>
                    </div>
                    <div className="flex items-center gap-3 ml-auto">
                        <ThemeToggle size="sm" />
                        <Link to="/" className="lg:hidden inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Home</span>
                        </Link>
                    </div>
                </div>
                <div className="flex-1 flex items-center justify-center py-1 sm:py-2">
                    <div className="w-full max-w-xl lg:max-w-2xl transition-all duration-200">
                        <Outlet />
                    </div>
                </div>
                <div className="pt-2 sm:pt-3 text-center text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                    <span>Protected by 256-bit SSL encryption & OpsPilot multi-tenant security</span>
                </div>
            </div>
        </div>
    );
};

export default AuthLayout;
