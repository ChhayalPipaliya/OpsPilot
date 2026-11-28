import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
    {
        q: "What is OpsPilot?",
        a: "OpsPilot is a multi-tenant Field Operations & Service Management SaaS platform designed specifically for service contractors. It coordinates the entire service lifecycle: inbound lead handling, job dispatch, mobile technician workflows, tamper-proof photo proof, customer OTP approval, instant invoicing, and automated recurring AMC reminders.",
    },
    {
        q: "Who can use OpsPilot?",
        a: "OpsPilot is engineered for owners, dispatch managers, and field technicians working in residential and commercial field services — ranging from independent 2-person repair teams to 50+ technician multi-branch service enterprises.",
    },
    {
        q: "Which industries and trades are supported?",
        a: "OpsPilot supports 8 primary field service categories out-of-the-box: AC / HVAC, Solar Energy, RO Water Purifiers, CCTV & Security Systems, Appliance Repair, Plumbing, Electrical, and Cleaning & Facility Care. Each trade comes with pre-configured services and customizable equipment fields.",
    },
    {
        q: "Can I manage field technicians and track their real-time status?",
        a: "Yes. Available on Growth and Business plans, dispatchers have visibility into technician assignments, GPS arrival stamps, current job progress, and daily volume directly from the web console.",
    },
    {
        q: "Can customers receive digital service reports?",
        a: "Absolutely. Upon job completion and customer sign-off (OTP sign-off available on Growth/Business tiers), OpsPilot generates a professional digital service report with before/after photos, parts replaced, and warranty details. Delivery via WhatsApp or email is available when notification gateway channels are enabled.",
    },
    {
        q: "Can technicians use OpsPilot on mobile devices?",
        a: "Yes. OpsPilot has a mobile-first interface designed for technicians in the field, allowing them to view assigned tickets, capture work photos, and record customer sign-offs on their smartphones.",
    },
    {
        q: "Is there a free trial?",
        a: "Yes, every new business account starts with a 7-day fully functional free trial with zero credit card required during registration.",
    },
];

export const FaqSection = () => {
    const [openIndex, setOpenIndex] = useState(0);
    const half = Math.ceil(faqs.length / 2);
    const leftFaqs = faqs.slice(0, half);
    const rightFaqs = faqs.slice(half);

    const FaqItem = ({ faq, index }) => {
        const isOpen = openIndex === index;
        return (
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white transition-shadow hover:shadow-sm">
                <button type="button" onClick={() => setOpenIndex(isOpen ? null : index)} aria-expanded={isOpen} className="w-full p-5 text-left flex items-center justify-between gap-4 focus:outline-none cursor-pointer">
                    <span className="text-sm font-semibold text-slate-800">{faq.q}</span>
                    <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transform transition-transform duration-200 ${isOpen ? "rotate-180 text-blue-600" : ""}`}/>
                </button>
                {isOpen && (
                    <div className="px-5 pb-5 text-sm text-slate-500 leading-relaxed border-t border-slate-100 pt-4 animate-in fade-in duration-150">{faq.a}</div>
                )}
            </div>
        );
    };

    return (
        <section id="faq" className="py-20 lg:py-28 bg-white border-t border-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto mb-14">
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-4">Frequently Asked Questions</span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4 font-heading">Common Questions About OpsPilot</h2>
                    <p className="text-base text-slate-500 leading-relaxed">Everything you need to know about our multi-tenant field service management platform.</p>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-3">{leftFaqs.map((faq, i) => <FaqItem key={i} faq={faq} index={i} />)}</div>
                    <div className="space-y-3">{rightFaqs.map((faq, i) => <FaqItem key={i + half} faq={faq} index={i + half} />)}</div>
                </div>
            </div>
        </section>
    );
};

export default FaqSection;