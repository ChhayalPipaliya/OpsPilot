import React, { useState } from "react";
import { Lock, ArrowRight } from "lucide-react";
import { useEntitlements } from "../../hooks/useEntitlements";
import { UpgradeModal } from "./UpgradeModal";
import { Button } from "../ui/Button";

export const FeatureGate = ({
    feature,
    featureName = "Feature",
    requiredPlan = "Growth",
    children,
    fallback = null,
    showBanner = true,
}) => {
    const { hasFeature } = useEntitlements();
    const [modalOpen, setModalOpen] = useState(false);
    const allowed = hasFeature(feature);

    if (allowed) {
        return <>{children}</>;
    }

    if (fallback) {
        return <>{fallback}</>;
    }

    if (!showBanner) {
        return null;
    }

    return (
        <div className="relative overflow-hidden rounded-2xl border border-violet-200 dark:border-violet-900/40 bg-gradient-to-br from-violet-50 via-white to-indigo-50 dark:from-slate-900 dark:via-slate-950 dark:to-violet-950/30 p-6 sm:p-8 text-center text-slate-900 dark:text-white my-6 shadow-sm dark:shadow-xl">
            <div className="max-w-md mx-auto space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-violet-100 dark:bg-violet-600/20 border border-violet-200 dark:border-violet-500/40 flex items-center justify-center text-violet-600 dark:text-violet-400 mx-auto shadow-sm dark:shadow-md">
                    <Lock className="w-6 h-6" />
                </div>
                <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">{requiredPlan} Plan Feature</span>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1">Unlock {featureName}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">Upgrade your organization’s plan to {requiredPlan} to enable {featureName.toLowerCase()} and supercharge your team’s operations.</p>
                </div>
                <div className="pt-2">
                    <Button type="button" variant="primary" size="md" onClick={() => setModalOpen(true)} iconRight={ArrowRight}
                        className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 border-none font-semibold shadow-lg shadow-violet-600/30"
                    >
                        Upgrade to {requiredPlan}
                    </Button>
                </div>
            </div>
            <UpgradeModal isOpen={modalOpen} onClose={() => setModalOpen(false)} featureName={featureName} requiredPlan={requiredPlan}/>
        </div>
    );
};