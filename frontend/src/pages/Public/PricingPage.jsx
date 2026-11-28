import React from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight, ShieldCheck, Zap, Building2 } from "lucide-react";

export const PricingPage = () => {
    const plans = [
        {
            name: "Starter",
            badge: "7-Day Free Trial",
            price: "₹499",
            period: "per month (₹4,990/year)",
            description: "Essential field dispatching & service tracking for independent contractors and small teams.",
            highlight: false,
            features: [
                "Up to 3 Active Field Technicians",
                "100 Service Jobs / month",
                "Up to 500 Customers & Equipment Profiles",
                "Mobile Before/After Photo Service Proof",
                "Digital Invoicing (GST compliant)",
                "Standard Email & Helpdesk Support",
            ],
            ctaText: "Start 7-Day Free Trial",
            ctaLink: "/register?plan=starter",
        },
        {
            name: "Growth",
            badge: "Most Popular",
            price: "₹999",
            period: "per month (₹9,990/year)",
            description: "Complete automation, live tracking, and OTP verification for scaling service businesses.",
            highlight: true,
            features: [
                "Up to 10 Active Field Technicians",
                "500 Service Jobs / month",
                "Live GPS Tracking & Route Status",
                "Customer OTP Completion Sign-Off",
                "Automated AMC & Service Reminders",
                "Parts Inventory Tracking (up to 250 parts)",
                "Technician Ratings & Performance Metrics",
                "Priority Support Access",
            ],
            ctaText: "Start 7-Day Free Trial",
            ctaLink: "/register?plan=growth",
        },
        {
            name: "Business",
            badge: "High Capacity",
            price: "₹1,999",
            period: "per month (₹19,990/year)",
            description: "High-volume operations with multi-branch capabilities, custom workflows, and API access.",
            highlight: false,
            features: [
                "Up to 50 Active Field Technicians",
                "2,500 Service Jobs / month",
                "Multi-Branch & Territory Management",
                "Automated WhatsApp & SMS Gateway Alerts",
                "Custom Workflows & Field Schemas",
                "Full API Access & Webhooks",
                "Comprehensive Audit Logs",
                "Priority Dedicated SLA",
            ],
            ctaText: "Start 7-Day Free Trial",
            ctaLink: "/register?plan=business",
        },
    ];

    return (
        <div className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-slate-900 dark:text-white">
            <div className="text-center max-w-3xl mx-auto mb-16">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">
                    <Zap className="w-3.5 h-3.5" /> Transparent, Predictable SaaS Pricing
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-6">Scalable Plans for Field Teams of Any Size</h1>
                <p className="text-lg text-slate-500 dark:text-slate-400">
                    Everything you need to schedule jobs, track field staff in real-time, capture digital evidence, and collect customer payments — without surprise surcharges.
                </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
                {plans.map((plan) => (
                    <div key={plan.name}
                        className={`rounded-2xl p-8 flex flex-col justify-between transition-all duration-200 ${plan.highlight
                            ? "bg-white dark:bg-slate-900 border-2 border-blue-500 shadow-2xl shadow-blue-500/10 relative"
                            : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                    >
                        {plan.highlight && (
                            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-blue-600 text-white text-xs font-bold uppercase tracking-wider shadow-md">
                                {plan.badge}
                            </span>
                        )}
                        <div>
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                                    {!plan.highlight && (
                                        <span className="text-xs text-blue-700 dark:text-blue-300 font-medium">{plan.badge}</span>
                                    )}
                                </div>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 min-h-[40px]">{plan.description}</p>
                            <div className="mb-6">
                                <div className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">{plan.price}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{plan.period}</div>
                            </div>
                            <div className="border-t border-slate-200 dark:border-slate-800 pt-6 mb-8">
                                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-4">Included Capabilities:</h4>
                                <ul className="space-y-3">
                                    {plan.features.map((feature, idx) => (
                                        <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
                                            <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                                            <span>{feature}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                        <Link to={plan.ctaLink}
                            className={`w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${plan.highlight
                                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/30" : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700"
                            }`}
                        >
                            <span>{plan.ctaText}</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                ))}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-950 p-5 mb-16">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white text-center mb-8">Every Plan Includes OpsPilot Core Reliability</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex gap-4 items-start">
                        <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 shrink-0">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Strict Tenant Isolation</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                PostgreSQL schema row-level security and tenant-scoped caching guarantee complete isolation of customer and invoice records.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4 items-start">
                        <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
                            <Zap className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Real-Time Redis Webhooks</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Instant delivery queues for SMS, WhatsApp alerts, and payment webhooks with automated retries and dead-letter queues.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4 items-start">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 shrink-0">
                            <Building2 className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Industry Custom Fields</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Tailored schemas out-of-the-box for HVAC, Solar, RO Water, CCTV, and Home Appliance repair workflows.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PricingPage;