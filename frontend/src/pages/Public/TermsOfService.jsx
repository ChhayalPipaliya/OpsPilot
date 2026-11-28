import React from "react";
import { FileText, CheckCircle2 } from "lucide-react";

export const TermsOfService = () => {
    const effectiveDate = "September 11, 2026";

    return (
        <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-slate-700 dark:text-slate-200">
            <div className="mb-10 pb-8 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-4">
                    <FileText className="w-3.5 h-3.5" /> Platform Agreement
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">Terms of Service</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">Last Updated: {effectiveDate} | Release: 1.0.0-rc.1</p>
            </div>
            <div className="space-y-5 text-sm leading-relaxed">
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">1. Agreement to Terms</h2>
                    <p>By registering for an account, accessing, or using the OpsPilot software-as-a-service platform ("Service"), you agree to be bound by these Terms of Service ("Terms") and our Privacy Policy. If you are entering into this agreement on behalf of a company, organization, or other legal entity, you represent that you have the authority to bind such entity to these Terms.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">2. Service Usage & Tenant Responsibilities</h2>
                    <div className="space-y-2">
                        <p>OpsPilot provides field operations management tools including dispatching, asset tracking, technician mobile execution, automated invoicing, customer OTP verification, and contract management.</p>
                        <p>As a Tenant, you agree to:</p>
                        <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
                            <li>Maintain the confidentiality of login credentials for all user accounts under your organization;</li>
                            <li>Ensure your technicians and dispatchers comply with applicable local laws when collecting customer details;</li>
                            <li>Provide accurate information and notify us immediately of any unauthorized access or security incidents;</li>
                            <li>Not attempt to reverse-engineer, decompile, or tamper with the platform's multi-tenant isolation safeguards.</li>
                        </ul>
                    </div>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">3. Subscriptions, Trials, and Billing</h2>
                    <p>New organizations may be granted an initial free trial (e.g. Starter Trial) with usage limits on active technicians and monthly service jobs. Paid subscriptions are billed in advance on a recurring monthly or annual basis. Failure to pay subscription fees may result in downgrade, workspace suspension, or termination in accordance with our grace period policies.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">4. Customer Invoicing & Payment Gateway Terms</h2>
                    <p>OpsPilot enables service businesses to generate invoices and collect payments from their end-customers using integrated payment providers (e.g. Razorpay). OpsPilot acts solely as a software workflow facilitator and is not a party to the underlying commercial transactions or warranties between the Tenant and its end-customers.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">5. Service Availability & SLA</h2>
                    <p>We strive to maintain a 99.9% uptime availability for the OpsPilot platform, excluding scheduled maintenance windows which will be communicated in advance. We maintain automated multi-datacenter failover, Redis-backed job queues, and nightly database backups to protect operational continuity.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">6. Termination & Data Portability</h2>
                    <p>You may cancel your subscription at any time through the Billing & Subscription portal. Upon termination, you have the right to request an export of your customer, job history, and invoice records within thirty (30) days, after which inactive workspace data will be queued for secure sanitization and deletion.</p>
                </section>
            </div>
        </div>
    );
};

export default TermsOfService;