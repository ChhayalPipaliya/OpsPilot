import React from "react";
import { ShieldCheck, Eye, Globe } from "lucide-react";

export const PrivacyPolicy = () => {
    const effectiveDate = "September 11, 2026";

    return (
        <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-slate-700 dark:text-slate-200">
            <div className="mb-10 pb-8 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">
                    <ShieldCheck className="w-3.5 h-3.5" /> Legal & Security Compliance
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">Privacy Policy</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">Effective Date: {effectiveDate} | Version: 1.0.0-rc.1</p>
            </div>
            <div className="space-y-5 text-sm leading-relaxed">
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">1. Introduction</h2>
                    <p>OpsPilot Technologies Inc. ("OpsPilot", "we", "us", or "our") operates the OpsPilot field operations and service management SaaS platform. This Privacy Policy describes how we collect, use, store, and protect information collected from registered tenant businesses ("Tenants"), their staff/technicians ("Users"), and the end-customers whose service information is processed through our platform ("End-Customers").</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">2. Information We Collect</h2>
                    <div className="space-y-3">
                        <p>
                            <strong className="text-slate-900 dark:text-white">A. Tenant & Account Information:</strong>{" "}
                            When you register for an OpsPilot workspace, we collect business name, industry classification, contact names, email addresses, phone numbers, and encrypted authentication credentials.
                        </p>
                        <p>
                            <strong className="text-slate-900 dark:text-white">B. Operational & Field Data:</strong>{" "}
                            In providing the service, our platform processes job schedules, work orders, service asset specifications, job site locations (GPS arrival coordinates recorded by technicians), before-and-after photo proofs, parts consumption logs, and customer OTP approval verifications.
                        </p>
                        <p>
                            <strong className="text-slate-900 dark:text-white">C. Financial & Payment Records:</strong>{" "}
                            For SaaS subscriptions and tenant invoices, we process billing contacts, tax identification numbers (GSTIN), invoice amounts, and transaction reference identifiers via our payment gateway partners (such as Razorpay). We do not store raw credit card numbers or sensitive banking secrets.
                        </p>
                    </div>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">3. Tenant Isolation & Data Segregation</h2>
                    <p>
                        OpsPilot is engineered with strict logical multi-tenancy. Every customer record, asset, job work order, and billing ledger is strictly bound to its respective organization ID (
                        <code className="text-blue-700 dark:text-blue-300 bg-white px-1 py-0.5 rounded">organization_id</code>). No tenant has access to another tenant's operational data, communications, or financial statistics.
                    </p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">4. How We Use Information</h2>
                    <ul className="list-disc pl-5 space-y-1.5 text-slate-700 dark:text-slate-200">
                        <li>To provide, operate, and maintain the OpsPilot platform;</li>
                        <li>To dispatch service technicians, verify on-site arrival, and validate completed work;</li>
                        <li>To generate GST-compliant invoices and facilitate digital payment reconciliations;</li>
                        <li>To send automated notifications (such as appointment confirmations, OTPs, and AMC renewal reminders);</li>
                        <li>To ensure system reliability, prevent abuse, and uphold role-based authorization controls.</li>
                    </ul>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">5. Data Retention & Security Measures</h2>
                    <p>We implement industry standard encryption (TLS 1.3 in transit, AES-256 at rest in production), HTTP-only JWT cookies, salted bcrypt password hashing, and role-based access control (RBAC). Service proof media is stored in isolated file paths. Tenants retain ownership of their operational data and may export or request complete deletion of their account upon termination of service.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">6. Contact & Privacy Inquiries</h2>
                    <p> If you have questions about this Privacy Policy or wish to exercise your data access or deletion rights, please contact our security team at{" "}
                        <a href="mailto:privacy@opspilot.com" className="text-blue-700 dark:text-blue-300 underline hover:text-blue-700">privacy@opspilot.com</a>{" "}
                        or visit our{" "}
                        <a href="/contact" className="text-blue-700 dark:text-blue-300 underline hover:text-blue-700">Support Center</a>.
                    </p>
                </section>
            </div>
        </div>
    );
};

export default PrivacyPolicy;