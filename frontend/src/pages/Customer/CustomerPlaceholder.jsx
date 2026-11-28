import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { CalendarPlus, Clock, Wrench, FileText, Receipt, CreditCard, History, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "../../components/ui";

const MODULE_CONFIG = {
    book: {
        title: "Book a Service",
        subtitle: "Schedule a new service visit with your technician",
        icon: CalendarPlus,
        description: "Direct self-service appointment scheduling and automated technician booking will be available in the upcoming customer release.",
    },
    requests: {
        title: "My Service Requests",
        subtitle: "Track your submitted support and maintenance tickets",
        icon: Clock,
        description: "You will be able to review ticket statuses, view dispatched technicians, and track resolution timelines here.",
    },
    jobs: {
        title: "My Active Jobs",
        subtitle: "Monitor in-progress work orders and technician visits",
        icon: Wrench,
        description: "Real-time job execution updates, step-by-step progress checklists, and live technician arrival tracking will appear here.",
    },
    quotations: {
        title: "Quotations & Estimates",
        subtitle: "Review and approve cost estimates for services & parts",
        icon: FileText,
        description: "You will be able to review detailed cost breakdowns, accept or decline proposals, and sign quotations digitally here.",
    },
    invoices: {
        title: "Invoices & Billing",
        subtitle: "Access detailed tax invoices and commercial statements",
        icon: Receipt,
        description: "Your completed service invoices, downloadable PDF receipts, and itemized billing summaries will be accessible here.",
    },
    payments: {
        title: "Payments & Receipts",
        subtitle: "Make secure online payments and manage transaction history",
        icon: CreditCard,
        description: "Instant digital payment links, online UPI/card settlements, and payment history logs will be available here.",
    },
    history: {
        title: "Service History",
        subtitle: "Complete chronological record of all past services",
        icon: History,
        description: "Past inspection reports, replaced component warranties, and digital service sign-offs will be archived here.",
    },
};

export const CustomerPlaceholder = ({ module }) => {
    const navigate = useNavigate();
    const location = useLocation();

    const moduleKey = module || location.pathname.split("/").filter(Boolean).pop() || "book";
    const config = MODULE_CONFIG[moduleKey] || {
        title: "Customer Portal Module",
        subtitle: "Feature Module",
        icon: Sparkles,
        description: "This feature module will be available in the upcoming release.",
    };

    const Icon = config.icon;
    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">{config.title}</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{config.subtitle}</p>
                    </div>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">
                    <Sparkles className="w-3 h-3 text-blue-700 dark:text-blue-300" />Available in Next Step
                </span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-xl">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-lg shadow-blue-500/5">
                    <Icon className="w-7 h-7" />
                </div>
                <div className="max-w-md space-y-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white font-heading">{config.title} is Coming Soon</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{config.description}</p>
                </div>
                <div className="pt-2">
                    <Button variant="secondary" size="sm" onClick={() => navigate("/customer")} className="text-xs font-semibold px-4 py-2">Return to Customer Dashboard</Button>
                </div>
            </div>
        </div>
    );
};

export default CustomerPlaceholder;