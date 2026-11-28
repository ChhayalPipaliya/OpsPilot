import React, { useState } from "react";
import { Mail, Phone, MapPin, Send, MessageSquare, CheckCircle2 } from "lucide-react";

export const ContactSupport = () => {
    const [submitted, setSubmitted] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        company: "",
        phone: "",
        subject: "Technical Support",
        message: "",
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitted(true);
    };

    return (
        <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-slate-900 dark:text-white">
            <div className="text-center max-w-2xl mx-auto mb-16">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">
                    <MessageSquare className="w-3.5 h-3.5" /> 24/7 Operations Helpdesk
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4">Contact OpsPilot Support & Sales</h1>
                <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
                    Have questions about our multi-tenant SaaS architecture, field technician workflows, or enterprise SLAs? Our engineering and support team is ready to assist.
                </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-4">
                            <Mail className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Email Support</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Guaranteed 4-hour SLA response for critical production incidents.</p>
                        <a href="mailto:support@opspilot.com" className="text-sm text-blue-700 dark:text-blue-300 hover:text-blue-700 font-medium">support@opspilot.com</a>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4">
                            <Phone className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Phone Hotline</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Monday to Saturday, 8:00 AM – 8:00 PM IST.</p>
                        <span className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">+91 1800-OPS-PILOT (Toll-Free)</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4">
                            <MapPin className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Headquarters</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed"> OpsPilot Technologies Inc.
                            <br /> Tech Park 4, BKC Cyber Hub,
                            <br /> Mumbai, MH 400051, India
                        </p>
                    </div>
                </div>
                <div className="md:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    {submitted ? (
                        <div className="text-center py-8">
                            <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Message Dispatched Successfully</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
                                Thank you for reaching out. A ticket has been created in our internal queue and our operations team will follow up with you within 2 hours.
                            </p>
                            <button onClick={() => setSubmitted(false)} className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-medium transition-colors">
                                Send Another Message
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Your Name *</label>
                                    <input type="text" required value={formData.name} placeholder="e.g. Vikas Sharma"
                                        onChange={(e) =>
                                            setFormData({ ...formData, name: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Email Address *</label>
                                    <input type="email" required value={formData.email} placeholder="vikas@apexcooling.com"
                                        onChange={(e) =>
                                            setFormData({ ...formData, email: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Company / Organization</label>
                                    <input type="text" value={formData.company} placeholder="Apex Cooling Solutions"
                                        onChange={(e) =>
                                            setFormData({ ...formData, company: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Subject *</label>
                                    <select value={formData.subject} className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                                        onChange={(e) =>
                                            setFormData({ ...formData, subject: e.target.value })
                                        }
                                    >
                                        <option value="Technical Support">Technical Support</option>
                                        <option value="Sales & Enterprise Quote">Sales & Enterprise Quote</option>
                                        <option value="Billing & Invoicing">Billing & Invoicing</option>
                                        <option value="Custom Industry Schema">Custom Industry Schema</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Message Details *</label>
                                <textarea required rows={4} value={formData.message}  placeholder="Describe your inquiry, request, or issue in detail..."
                                    onChange={(e) =>
                                        setFormData({ ...formData, message: e.target.value })
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                                />
                            </div>
                            <button type="submit" className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all cursor-pointer">
                                <Send className="w-4 h-4" />
                                <span>Submit Inquiry</span>
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ContactSupport;