import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ArrowRight, Zap } from "lucide-react";

export const PRICING_PLANS = [
    {
        id: "starter",
        name: "Starter",
        tagline: "Ideal for independent contractors & small service shops.",
        currency: "₹",
        monthlyPrice: 499,
        annualPrice: 399,
        popular: false,
        features: [
            "Up to 3 Field Technicians",
            "Customer & Equipment Profiles",
            "Mobile Photo Service Proof",
            "Basic Job Dispatching",
            "Digital Invoicing (GST compliant)",
            "Standard Support",
        ],
        ctaText: "Start 7-Day Free Trial",
    },
    {
        id: "growth",
        name: "Growth",
        tagline: "Built for scaling service businesses with multiple crews.",
        currency: "₹",
        monthlyPrice: 999,
        annualPrice: 799,
        popular: true,
        badge: "Most Popular",
        features: [
            "Up to 12 Field Technicians",
            "Live GPS Tracking & Route Visibility",
            "Customer OTP Completion Sign-Off",
            "Automated AMC & Service Reminders",
            "Custom Fields & Trade Workflows",
            "UPI / QR & Mobile Payment Collection",
            "Priority WhatsApp & Phone Support",
        ],
        ctaText: "Start 7-Day Free Trial",
    },
    {
        id: "business",
        name: "Business",
        tagline: "For established multi-branch contractors & franchises.",
        currency: "₹",
        monthlyPrice: 1999,
        annualPrice: 1599,
        popular: false,
        features: [
            "Unlimited Field Technicians",
            "Multi-Branch & Territory Management",
            "Advanced Inventory & Part Serial Tracking",
            "Automated WhatsApp & SMS Notifications",
            "Custom Staff Roles & Audit Logs",
            "Dedicated Account Manager",
            "99.9% SLA & Custom Data Exports",
        ],
        ctaText: "Contact Enterprise Sales",
    },
];

export const PricingSection = () => {
    const [isAnnual, setIsAnnual] = useState(false);
    const navigate = useNavigate();

    return (
        <section id="pricing" className="py-20 lg:py-28 bg-slate-50 border-t border-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto mb-10">
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-4">
                        Transparent Pricing (India)
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4 font-heading">
                        Predictable Pricing to Scale Your Operations
                    </h2>
                    <p className="text-base text-slate-500 leading-relaxed">
                        Choose the plan that matches your current crew size. Upgrade or cancel anytime with zero lock-in contracts.
                    </p>
                </div>
                <div className="flex items-center justify-center gap-3 mb-12">
                    <span className={`text-sm font-medium ${!isAnnual ? "text-slate-900" : "text-slate-400"}`}>Monthly</span>
                    <button type="button" onClick={() => setIsAnnual(!isAnnual)} aria-label="Toggle annual pricing discount"
                        className="relative w-12 h-6 rounded-full border border-slate-200 transition-colors cursor-pointer focus:outline-none"
                        style={{ background: isAnnual ? "#2563eb" : "#e2e8f0" }}
                    >
                        <div className={`w-4 h-4 rounded-full bg-white shadow-sm absolute top-0.5 transform transition-transform ${isAnnual ? "translate-x-6" : "translate-x-0.5"}`} />
                    </button>
                    <div className="flex items-center gap-2">
                        <span className={`text-sm font-medium ${isAnnual ? "text-slate-900" : "text-slate-400"}`}>Annual</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">Save 20%</span>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
                    {PRICING_PLANS.map((plan) => {
                        const price = isAnnual ? plan.annualPrice : plan.monthlyPrice;
                        return (
                            <div
                                key={plan.id}
                                className={`relative rounded-2xl flex flex-col text-left transition-all duration-200 ${
                                    plan.popular
                                        ? "bg-blue-600 border-2 border-blue-600 shadow-2xl shadow-blue-600/20 -translate-y-2" : "bg-white border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-1"
                                }`}
                            >
                                {plan.popular && (
                                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                                        <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-amber-900 shadow-md">
                                            <Zap className="w-3 h-3" /> {plan.badge}
                                        </span>
                                    </div>
                                )}
                                <div className="p-7 flex-1 flex flex-col">
                                    <h3 className={`text-lg font-extrabold mb-1 ${plan.popular ? "text-white" : "text-slate-900"}`}>{plan.name}</h3>
                                    <p className={`text-xs leading-relaxed min-h-[36px] mb-6 ${plan.popular ? "text-blue-100" : "text-slate-400"}`}>{plan.tagline}</p>
                                    <div className={`flex items-baseline gap-1 mb-6 pb-6 border-b ${plan.popular ? "border-blue-500" : "border-slate-100"}`}>
                                        <span className={`text-4xl font-extrabold ${plan.popular ? "text-white" : "text-slate-900"}`}>
                                            {plan.currency}{price.toLocaleString("en-IN")}
                                        </span>
                                        <span className={`text-sm font-medium ${plan.popular ? "text-blue-200" : "text-slate-400"}`}>/ month</span>
                                        {isAnnual && (
                                            <span className={`text-[11px] ml-2 font-semibold ${plan.popular ? "text-blue-200" : "text-emerald-500"}`}>(Billed Annually)</span>
                                        )}
                                    </div>
                                    <ul className="space-y-3 mb-8 flex-1">
                                        {plan.features.map((feat, fIdx) => (
                                            <li key={fIdx} className={`flex items-start gap-2.5 text-sm ${plan.popular ? "text-blue-50" : "text-slate-600"}`}>
                                                <Check className={`w-4 h-4 shrink-0 mt-0.5 ${plan.popular ? "text-blue-200" : "text-emerald-500"}`} />
                                                {feat}
                                            </li>
                                        ))}
                                    </ul>
                                    <button onClick={() => navigate("/register")}
                                        className={`flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold transition-all ${
                                            plan.popular ? "bg-white text-blue-600 hover:bg-blue-50 shadow-sm" : "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
                                        }`}
                                    >
                                        {plan.ctaText} <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <p className="text-center text-xs text-slate-400 mt-8">All plans include a 14-day free trial. No credit card required. Cancel anytime.</p>
            </div>
        </section>
    );
};

export default PricingSection;