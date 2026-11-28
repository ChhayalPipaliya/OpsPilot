import React, { useState } from "react";
import { Sparkles, Mail, Bell, Eye, Check, AlertCircle } from "lucide-react";
import { Button } from "../ui";

const ALLOWED_VARS = [
    {
        category: "Customer",
        vars: ["customer.name", "customer.phone", "customer.email"],
    },
    {
        category: "Job & Service",
        vars: [ "job.number", "job.scheduled_date", "job.scheduled_time", "service.name", "technician.name", "service_report.url"],
    },
    {
        category: "Asset & Coverage",
        vars: [ "asset.name", "warranty.expiry_date", "amc.expiry_date", "amc.visits_remaining"],
    },
    {
        category: "Billing",
        vars: [ "invoice.number", "invoice.amount_due", "payment.receipt_number", "payment.amount", "business.name"],
    },
];

const SAMPLE_DATA = {
    "customer.name": "Rahul Sharma",
    "customer.phone": "+91 98765 43210",
    "customer.email": "rahul@example.com",
    "job.number": "JOB-1024",
    "job.scheduled_date": "12 Sep 2026",
    "job.scheduled_time": "10:30 AM",
    "service.name": "AC Compressor Overhaul",
    "technician.name": "Vikram Singh",
    "service_report.url": "https://app.opspilot.com/jobs/report/SR-1024",
    "asset.name": "Voltas 1.5 Ton Split AC",
    "warranty.expiry_date": "31 Dec 2026",
    "amc.expiry_date": "15 Aug 2027",
    "amc.visits_remaining": "3",
    "invoice.number": "INV-2026-0042",
    "invoice.amount_due": "₹1,499.00",
    "payment.receipt_number": "REC-98210",
    "payment.amount": "₹1,499.00",
    "business.name": "Apex Cooling & Services",
};

export const TemplateEditor = ({
    template,
    onSave,
    onCancel,
    saving = false,
}) => {
    const [formData, setFormData] = useState({
        name: template?.name || "",
        key: template?.key || "JOB_SCHEDULED",
        channel: template?.channel || "WHATSAPP",
        subject: template?.subject || "",
        body: template?.body || "",
    });
    const [activeTarget, setActiveTarget] = useState("body");
    const [error, setError] = useState(null);

    const insertVariable = (varName) => {
        const token = `{{${varName}}}`;
        if (activeTarget === "subject") {
            setFormData((prev) => ({
                ...prev,
                subject: `${prev.subject} ${token}`.trim(),
            }));
        } else {
            setFormData((prev) => ({
                ...prev,
                body: `${prev.body} ${token}`.trim(),
            }));
        }
    };

    const getPreviewText = (text) => {
        if (!text) return "";
        return text.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, v) => {
            return SAMPLE_DATA[v.trim()] || match;
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.name || !formData.body) {
            setError("Template name and body are required.");
            return;
        }
        if (formData.channel === "EMAIL" && !formData.subject) {
            setError("Subject line is required for Email templates.");
            return;
        }
        setError(null);
        onSave(formData);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
            {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-700 dark:text-red-300" />
                    <span>{error}</span>
                </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Template Title</label>
                    <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Customer Job Scheduled WhatsApp"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500" required
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Channel</label>
                    <select value={formData.channel}  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        onChange={(e) =>
                            setFormData({ ...formData, channel: e.target.value })
                        }
                    >
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="EMAIL">Email</option>
                        <option value="SMS">SMS</option>
                        <option value="IN_APP">In-App</option>
                    </select>
                </div>
            </div>
            {formData.channel === "EMAIL" && (
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Email Subject</label>
                    <input type="text" value={formData.subject} onFocus={() => setActiveTarget("subject")} placeholder="e.g. Service Scheduled: {{service.name}} on {{job.scheduled_date}}"
                        onChange={(e) =>
                            setFormData({ ...formData, subject: e.target.value })
                        }
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                </div>
            )}
            <div className="space-y-1">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Message Body</label>
                    {formData.channel === "SMS" && (
                        <span className={`text-[10px] font-mono ${formData.body.length > 160 ? "text-amber-800" : "text-slate-500 dark:text-slate-400"}`}>
                            {formData.body.length} / 160 chars (
                            {Math.ceil(formData.body.length / 160) || 1} SMS)
                        </span>
                    )}
                </div>
                <textarea rows={5} value={formData.body} onFocus={() => setActiveTarget("body")} onChange={(e) => setFormData({ ...formData, body: e.target.value })} placeholder="Type message content or click variable pills below to insert..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 leading-relaxed resize-none" required
                />
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                    <span>Insert Allowlisted Variables (into {activeTarget}):</span>
                </div>
                <div className="space-y-2">
                    {ALLOWED_VARS.map((cat) => (
                        <div key={cat.category} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400 font-mono text-[10px] mr-1">{cat.category}:</span>
                            {cat.vars.map((v) => (
                                <button key={v} type="button" onClick={() => insertVariable(v)} className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 text-[10px] font-mono transition cursor-pointer">
                                    +{v}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Eye className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                    <span>Live Interpolated Preview (Mock Context):</span>
                </div>
                {formData.channel === "EMAIL" && formData.subject && (
                    <div className="text-xs font-semibold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-950 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                        Subject: {getPreviewText(formData.subject)}
                    </div>
                )}
                <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 font-sans leading-relaxed">
                    {getPreviewText(formData.body) || (
                        <span className="text-slate-600 dark:text-slate-300 italic">Empty body preview</span>
                    )}
                </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <Button variant="ghost" size="sm" type="button" onClick={onCancel} className="text-xs">Cancel</Button>
                <Button variant="primary" size="sm" type="submit" disabled={saving} iconLeft={Check} className="text-xs whitespace-nowrap">
                    {saving ? "Saving..." : "Save Template"}
                </Button>
            </div>
        </form>
    );
};

export default TemplateEditor;