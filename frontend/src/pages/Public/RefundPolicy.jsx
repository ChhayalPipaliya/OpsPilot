import React from "react";
import { RefreshCw, HelpCircle } from "lucide-react";

export const RefundPolicy = () => {
    const effectiveDate = "September 11, 2026";

    return (
        <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-slate-700 dark:text-slate-200">
            <div className="mb-10 pb-8 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-4">
                    <RefreshCw className="w-3.5 h-3.5" /> Commercial Transparency
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">Refund & Cancellation Policy</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">Effective Date: {effectiveDate} | Release: 1.0.0-rc.1</p>
            </div>
            <div className="space-y-5 text-sm leading-relaxed">
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">1. Scope of this Policy</h2>
                    <p>This policy governs refunds and cancellations for OpsPilot SaaS subscription plans purchased by contractors and service companies. Please note that transactions between your service business and your retail or commercial end-customers are governed independently by your own company's customer service agreements.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">2. 14-Day Free Trial Period</h2>
                    <p>OpsPilot offers a 14-day fully-featured trial on starter tiers without upfront payment. You can evaluate technician dispatch, digital proofs, customer approvals, and invoicing features with zero financial obligation.</p>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">3. SaaS Subscription Refunds</h2>
                    <div className="space-y-2">
                        <p>
                            <strong className="text-slate-900 dark:text-white">Monthly Subscriptions:</strong> You can cancel your monthly subscription at any time. Your subscription will remain active until the end of the current billing cycle, and no further charges will be incurred. We do not provide prorated refunds for partial month usage.
                        </p>
                        <p>
                            <strong className="text-slate-900 dark:text-white">Annual Subscriptions:</strong> If you cancel an annual plan within thirty (30) days of your initial purchase or renewal, you may request a full refund minus a 10% administrative processing fee. Refund requests submitted after 30 days will receive prorated credits applied to future billing periods.
                        </p>
                    </div>
                </section>
                <section>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-3">4. Requesting a Refund</h2>
                    <p>To submit a refund request, please email{" "}
                        <a href="mailto:billing@opspilot.com" className="text-blue-700 dark:text-blue-300 underline hover:text-blue-700">billing@opspilot.com</a>{" "} with your organization slug, registered email, and transaction ID. All approved refunds are processed back to the original payment method (via Razorpay/UPI/Card) within 5 to 7 business days.
                    </p>
                </section>
            </div>
        </div>
    );
};

export default RefundPolicy;