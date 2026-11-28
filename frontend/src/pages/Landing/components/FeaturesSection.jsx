import React from "react";
import { Users, CalendarCheck, Wrench, Camera, History, Receipt, BellRing, Layers, BarChart3, Package, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const features = [
    {
        title: "Service & Job Management",
        description: "Create, assign, schedule and track service jobs from inbound request to close.",
        icon: CalendarCheck,
        color: "blue",
    },
    {
        title: "Team & Technician Coordination",
        description: "Manage your team, assign tasks and monitor your field crew performance.",
        icon: Users,
        color: "indigo",
    },
    {
        title: "Customer Management",
        description: "Keep your customer information organized and easily accessible always.",
        icon: Wrench,
        color: "violet",
    },
    {
        title: "Scheduling & Calendar",
        description: "Plan appointments and optimize your daily schedule effortlessly.",
        icon: CalendarCheck,
        color: "sky",
    },
    {
        title: "Payments & Invoicing",
        description: "Generate invoices, track payments and manage your cash flow without delays.",
        icon: Receipt,
        color: "emerald",
    },
    {
        title: "Reports & Analytics",
        description: "Get data-driven insights on your business with comprehensive reports.",
        icon: BarChart3,
        color: "blue",
    },
    {
        title: "Company Operations",
        description: "Streamline your internal processes, manage company settings efficiently.",
        icon: Layers,
        color: "indigo",
    },
    {
        title: "Inventory Management",
        description: "Track parts, tools and stock availability where your business operates.",
        icon: Package,
        color: "amber",
    },
];

const colorMap = {
    blue: { bg: "bg-blue-50", border: "border-blue-100", icon: "text-blue-600", hover: "group-hover:bg-blue-600" },
    indigo: { bg: "bg-indigo-50", border: "border-indigo-100", icon: "text-indigo-600", hover: "group-hover:bg-indigo-600" },
    violet: { bg: "bg-violet-50", border: "border-violet-100", icon: "text-violet-600", hover: "group-hover:bg-violet-600" },
    sky: { bg: "bg-sky-50", border: "border-sky-100", icon: "text-sky-600", hover: "group-hover:bg-sky-600" },
    emerald: { bg: "bg-emerald-50", border: "border-emerald-100", icon: "text-emerald-600", hover: "group-hover:bg-emerald-600" },
    amber: { bg: "bg-amber-50", border: "border-amber-100", icon: "text-amber-600", hover: "group-hover:bg-amber-600" },
};

export const FeaturesSection = () => {
    return (
        <section id="features" className="py-20 lg:py-28 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto mb-16">
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-4">
                        Key Features
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4 font-heading">
                        Powerful Features for Growing Businesses
                    </h2>
                    <p className="text-base text-slate-500 leading-relaxed">
                        Everything your service business needs — from team coordination and job scheduling to customer management and invoicing, in one flexible platform.
                    </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {features.map((feature, idx) => {
                        const Icon = feature.icon;
                        const c = colorMap[feature.color] || colorMap.blue;
                        return (
                            <div key={idx} className="group p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 hover:-translate-y-1 text-left flex flex-col">
                                <div className={`w-11 h-11 rounded-xl ${c.bg} ${c.border} border flex items-center justify-center mb-4 transition-colors duration-200 ${c.hover} group-hover:text-white`}>
                                    <Icon className={`w-5 h-5 ${c.icon} group-hover:text-white transition-colors`} />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800 mb-2 group-hover:text-blue-700 transition-colors">{feature.title}</h3>
                                <p className="text-sm text-slate-500 leading-relaxed flex-1">{feature.description}</p>
                                <button className="mt-4 flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                    Explore feature <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default FeaturesSection;